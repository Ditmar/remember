/*
 * Everything here uses the time zone of the device. Days are counted on the
 * calendar, never as 24 hours, because some have 23 or 25.
 */

export interface DayWords {
  today: string
  yesterday: string
  tomorrow: string
}

export interface DateStyle {
  /** For Intl: "es-BO". */
  locale: string
  /** 2:30 PM instead of 14:30. */
  hour12: boolean
}

export type Dates = ReturnType<typeof datesIn>

/** "jueves, 12 nov" starts a title: "Jueves, 12 nov". */
const capitalized = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/** How dates are written in one language. */
export function datesIn({ locale, hour12 }: DateStyle, words: DayWords) {
  function formatter(options: Intl.DateTimeFormatOptions) {
    const format = new Intl.DateTimeFormat(locale, options)
    // Some systems separate "PM" with a special space that not every font has.
    return (date: Date) => format.format(date).replace(/[\u202f\u00a0]/g, ' ')
  }
  /** With the year only if it is another one. */
  function day(options: Intl.DateTimeFormatOptions) {
    const thisYear = formatter(options)
    const otherYear = formatter({ ...options, year: 'numeric' })
    return (date: Date, now: Date) => (sameYear(date, now) ? thisYear(date) : otherYear(date))
  }

  const formatTime = formatter({ hour: 'numeric', minute: '2-digit', hour12 })
  const formatDay = day({ month: 'short', day: 'numeric' })
  const monthDayYear = formatter({ month: 'short', day: 'numeric', year: 'numeric' })
  const shortWeekday = day({ weekday: 'short', month: 'short', day: 'numeric' })
  const longWeekday = day({ weekday: 'long', month: 'short', day: 'numeric' })
  const longDay = formatter({ weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
  const fullDay = day({ weekday: 'long', month: 'long', day: 'numeric' })
  const weekdayName = formatter({ weekday: 'short' })
  const monthName = formatter({ month: 'short' })
  function dueDay(date: Date, now: Date): string {
    if (isSameDay(date, now)) return words.today
    if (isSameDay(date, addDays(now, 1))) return words.tomorrow
    return capitalized(shortWeekday(date, now))
  }
  /** Without the time: "Tomorrow, Mon, Dec 28" or "Thu, Nov 12". */
  function formatDueDay(date: Date, now: Date): string {
    const name = dueDay(date, now)
    const weekday = shortWeekday(date, now)
    return name === capitalized(weekday) ? name : `${name}, ${weekday}`
  }

  return {
    formatTime,
    /** "Nov 8", with the year only if it is another one. */
    formatDay,
    /** "Nov 8 · 6:20 PM" */
    formatSaved: (date: Date, now: Date) => `${formatDay(date, now)} · ${formatTime(date)}`,
    /** "Nov 8, 2026 · 6:20 PM", for when there is room to be exact. */
    formatExact: (date: Date) => `${monthDayYear(date)} · ${formatTime(date)}`,
    /** "Thursday, Nov 12, 2026" */
    formatLongDay: (date: Date) => capitalized(longDay(date)),
    /** "Monday, November 9", with the year only if it is another one. */
    formatFullDay: (date: Date, now: Date) => capitalized(fullDay(date, now)),
    /** A page of a calendar: "09" and "MON · NOV". */
    formatPage: (date: Date) => ({
      day: String(date.getDate()).padStart(2, '0'),
      name: `${weekdayName(date)} · ${monthName(date)}`.replaceAll('.', '').toLocaleUpperCase(),
    }),
    /** The title of a day in a list: "Yesterday · Sunday, Nov 8". */
    formatDayTitle(date: Date, now: Date): string {
      const name = longWeekday(date, now)
      if (isSameDay(date, now)) return `${words.today} · ${name}`
      if (isSameDay(date, addDays(now, -1))) return `${words.yesterday} · ${name}`
      return capitalized(name)
    },
    /** When something has to be done: "Today · 2:30 PM" or "Thu, Nov 12 · 2:30 PM". Without a time, only the day. */
    formatDue: (date: Date, now: Date, hasTime = true) =>
      hasTime ? `${dueDay(date, now)} · ${formatTime(date)}` : formatDueDay(date, now),
    formatDueDay,
    /** The day itself, even if it is tomorrow: "Wednesday, Dec 30 · 2:30 PM". */
    formatDate: (date: Date, now: Date, hasTime: boolean) =>
      capitalized(hasTime ? `${longWeekday(date, now)} · ${formatTime(date)}` : longWeekday(date, now)),
    /** Some days in a row: "Dec 28 – Jan 3". */
    formatDays: (first: Date, last: Date, now: Date) => `${formatDay(first, now)} – ${formatDay(last, now)}`,
  }
}

const sameYear = (a: Date, b: Date) => a.getFullYear() === b.getFullYear()

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function isSameDay(a: Date, b: Date): boolean {
  return sameYear(a, b) && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export const isSameMonth = (a: Date, b: Date) => sameYear(a, b) && a.getMonth() === b.getMonth()

export function atTime(day: Date, hours: number, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)
}

/** The last millisecond of a day. From the start of the next one, because some days have 23 or 25 hours. */
export const endOfDay = (day: Date): Date => new Date(addDays(day, 1).getTime() - 1)

/** The chosen day, at the time it already had or, the first time, at one that has not passed. */
export function withDay(current: Date | null, day: Date, now: Date): Date {
  if (current) return atTime(day, current.getHours(), current.getMinutes())
  const morning = atTime(day, 9, 0)
  if (morning > now) return morning
  const nextHour = atTime(day, now.getHours() + 1, 0)
  return isSameDay(nextHour, day) ? nextHour : atTime(day, 23, 59)
}
