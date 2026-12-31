import { addDays, atTime, endOfDay } from './dates'

export const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
export type Weekday = (typeof weekdays)[number]

/** On which days of the week something is done, and until when. */
export interface Rule {
  /** From Monday to Sunday, once each. */
  days: Weekday[]
  /** The last day that can have one, such as 2027-03-30. */
  until: string
}

export interface Repeat extends Rule {
  timeZone: string
  /** The next ones, that only the API says. The phone warns of them without asking again. */
  upcoming?: string[]
}

interface Moment {
  dueAt: string
  hasTime: boolean
}

/** The same as in the API: how long a series lasts if nobody says it. */
const USUAL_MONTHS = 3

export const zoneOfPhone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export const weekdayOf = (date: Date): Weekday => weekdays[(date.getDay() + 6) % 7]!

/** Such as 2027-03-30. */
export const dayOf = (date: Date): string =>
  [String(date.getFullYear()), ...[date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0'))].join('-')

export function dateOfDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date)
}

/** The last day of a series that starts on this one. */
export function usualEnd(first: Date): string {
  const month = first.getMonth() + USUAL_MONTHS
  // Three months from November 30 is the last day of February.
  const lastOfMonth = new Date(first.getFullYear(), month + 1, 0).getDate()
  return dayOf(new Date(first.getFullYear(), month, Math.min(first.getDate(), lastOfMonth) - 1))
}

/**
 * A series as the API would save it: it starts on the first of its days that has not passed,
 * and does not end before.
 */
export function startingOn({ dueAt, hasTime }: Moment, { days, until }: Rule, now: Date): Moment & { repeat: Repeat } {
  const written = new Date(dueAt)
  const from = written > now ? written : now
  const at = (day: Date) => (hasTime ? atTime(day, written.getHours(), written.getMinutes()) : endOfDay(day))
  const first = Array.from({ length: 8 }, (_, count) => at(addDays(from, count))).find((date) => date > now && days.includes(weekdayOf(date))) ?? written
  return { dueAt: first.toISOString(), hasTime, repeat: { days, until: dayOf(first) > until ? usualEnd(first) : until, timeZone: zoneOfPhone() } }
}

/** Without what only the API says. */
export const ruleOf = ({ days, until, timeZone }: Repeat): Repeat => ({ days, until, timeZone })

export function isSameRepeat(a: Repeat | null | undefined, b: Repeat | null | undefined): boolean {
  if (!a || !b) return !a && !b
  return a.until === b.until && a.timeZone === b.timeZone && a.days.join() === b.days.join()
}

export interface RepeatWords {
  every: string
  range: (first: Weekday, last: Weekday) => string
  on: (days: Weekday[]) => string
}

/** "every day", "Monday to Friday" or "on Mondays and Thursdays". */
export function daysText(days: Weekday[], words: RepeatWords): string {
  const [first, last] = [days[0], days.at(-1)]
  if (days.length === weekdays.length) return words.every
  if (first && last && days.length > 2 && weekdays.indexOf(last) - weekdays.indexOf(first) === days.length - 1) return words.range(first, last)
  return words.on(days)
}
