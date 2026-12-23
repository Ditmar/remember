/*
 * Everything here uses the time zone of the device. Days are counted on the
 * calendar, never as 24 hours, because some have 23 or 25.
 */

function formatter(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat('en-US', options)
  // Some systems separate "PM" with a special space that not every font has.
  return (date: Date) => format.format(date).replace(/\u202f/g, ' ')
}

export const formatTime = formatter({ hour: 'numeric', minute: '2-digit' })
const monthDay = formatter({ month: 'short', day: 'numeric' })
const monthDayYear = formatter({ month: 'short', day: 'numeric', year: 'numeric' })
const weekday = formatter({ weekday: 'short' })
const longWeekday = formatter({ weekday: 'long' })

const sameYear = (a: Date, b: Date) => a.getFullYear() === b.getFullYear()

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function isSameDay(a: Date, b: Date): boolean {
  return sameYear(a, b) && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** "Nov 8", with the year only if it is another one. */
export function formatDay(date: Date, now: Date): string {
  return sameYear(date, now) ? monthDay(date) : monthDayYear(date)
}

/** "Nov 8 · 6:20 PM" */
export function formatSaved(date: Date, now: Date): string {
  return `${formatDay(date, now)} · ${formatTime(date)}`
}

/** "Nov 8, 2026 · 6:20 PM", for when there is room to be exact. */
export const formatExact = (date: Date) => `${monthDayYear(date)} · ${formatTime(date)}`

/** "Thursday, Nov 12, 2026" */
export const formatLongDay = (date: Date) => `${longWeekday(date)}, ${monthDayYear(date)}`

/** The title of a day in a list: "Yesterday · Sunday, Nov 8". */
export function formatDayTitle(date: Date, now: Date): string {
  const day = `${longWeekday(date)}, ${formatDay(date, now)}`
  if (isSameDay(date, now)) return `Today · ${day}`
  if (isSameDay(date, addDays(now, -1))) return `Yesterday · ${day}`
  return day
}

/** When something has to be done: "Today · 2:30 PM" or "Thu, Nov 12 · 2:30 PM". */
export function formatDue(date: Date, now: Date): string {
  let day = `${weekday(date)}, ${formatDay(date, now)}`
  if (isSameDay(date, now)) day = 'Today'
  else if (isSameDay(date, addDays(now, 1))) day = 'Tomorrow'
  return `${day} · ${formatTime(date)}`
}

export function atTime(day: Date, hours: number, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)
}

/** The chosen day, at the time it already had or, the first time, at one that has not passed. */
export function withDay(current: Date | null, day: Date, now: Date): Date {
  if (current) return atTime(day, current.getHours(), current.getMinutes())
  const morning = atTime(day, 9, 0)
  if (morning > now) return morning
  const nextHour = atTime(day, now.getHours() + 1, 0)
  return isSameDay(nextHour, day) ? nextHour : atTime(day, 23, 59)
}
