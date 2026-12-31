import { addDays, atTime, datesIn, endOfDay, isSameDay, withDay } from '@/domain/dates'
import { dueGroup, groupByDay, groupByDue, isDueOn, markDays } from '@/domain/lists'
import { alertTime, type Memory, taskStatus } from '@/domain/memory'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'

const { formatDayTitle, formatDue, formatSaved } = datesIn({ locale: 'en-US', hour12: true }, en.days)

/*
 * `npm run test:zones` runs this file in several time zones. Nothing here
 * assumes one: the days of two whole years include every change of hour.
 */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
const everyDay = Array.from({ length: 731 }, (_, index) => new Date(2026, 0, 1 + index, 12))

const memory = (changes: Partial<Memory>): Memory => ({
  id: String(Math.random()),
  photos: [],
  checklist: [],
  mentionedDate: null,
  shared: null,
  documents: [],
  facts: [],
  warranty: null,
  conflicts: [],
  text: 'Return the book',
  person: null,
  place: null,
  item: null,
  task: null,
  createdAt: new Date(2026, 10, 9, 10).toISOString(),
  updatedAt: new Date(2026, 10, 9, 10).toISOString(),
  ...changes,
})
const due = (date: Date | null) => memory({ task: { dueAt: date && date.toISOString(), hasTime: date !== null, completedAt: null } })

describe(`in ${zone}`, () => {
  it('knows yesterday, today and tomorrow on every day of two years', () => {
    for (const noon of everyDay) {
      // From the first minute of the day to the last, which is where mistakes happen.
      for (const now of [atTime(noon, 0, 0), noon, atTime(noon, 23, 59)]) {
        expect(isSameDay(now, noon)).toBe(true)
        expect(formatDayTitle(atTime(noon, 8, 0), now)).toMatch(/^Today · /)
        expect(formatDayTitle(atTime(addDays(noon, -1), 23, 59), now)).toMatch(/^Yesterday · /)
        expect(formatDue(atTime(addDays(noon, 1), 0, 30), now)).toMatch(/^Tomorrow · /)
        expect(formatDue(atTime(addDays(noon, 2), 9, 0), now)).not.toMatch(/^To/)
      }
    }
  })

  it('moves one day at a time, without skipping or repeating any', () => {
    let day = new Date(2026, 0, 1)
    for (const expected of everyDay) {
      expect(isSameDay(day, expected)).toBe(true)
      day = addDays(day, 1)
    }
  })

  it('keeps the chosen time when the day changes, also across a change of hour', () => {
    const now = new Date(2026, 0, 1, 8)
    for (const day of everyDay.slice(1)) {
      const moved = withDay(new Date(2026, 5, 15, 14, 30), day, now)
      expect([isSameDay(moved, day), moved.getHours(), moved.getMinutes()]).toEqual([true, 14, 30])
    }
  })

  it('marks each day of a calendar once, with what matters most', () => {
    const now = new Date(2026, 10, 9, 12)
    const list = [
      due(new Date(2026, 10, 8, 23, 59)),
      due(new Date(2026, 10, 9, 14, 30)),
      due(new Date(2026, 10, 12, 0, 0)),
      due(null),
    ]
    const start = (date: number) => new Date(2026, 10, date).getTime()
    expect([...markDays(list, now)]).toEqual([[start(8), 'overdue'], [start(9), 'today'], [start(12), 'upcoming']])
    expect(markDays([...list, due(new Date(2026, 10, 9, 8))], now).get(start(9))).toBe('overdue')
    expect(markDays([due(new Date(2026, 10, 9, 8)), ...list], now).get(start(9))).toBe('overdue')
    expect(list.filter((memory) => isDueOn(memory, new Date(2026, 10, 12, 18)))).toEqual([list[2]])
  })

  it('ends each day right before the next one, whatever its hours', () => {
    for (const day of everyDay) {
      const end = endOfDay(day)
      expect(isSameDay(end, day)).toBe(true)
      expect(new Date(end.getTime() + 1)).toEqual(addDays(day, 1))
      const task = { dueAt: end.toISOString(), hasTime: false, completedAt: null }
      const book = memory({ task })
      // It belongs to its day and is not overdue until it ends.
      expect(taskStatus(task, atTime(day, 23, 59))).toBe('pending')
      expect(dueGroup(book, atTime(day, 0, 0))).toBe('today')
      expect(taskStatus(task, addDays(day, 1))).toBe('overdue')
      expect(isDueOn(book, day)).toBe(true)
      expect(isDueOn(book, addDays(day, 1))).toBe(false)
      expect([...markDays([book], atTime(day, 12, 0)).keys()]).toEqual([addDays(day, 0).getTime()])
      const alert = alertTime(task)!
      expect([isSameDay(alert, day), alert.getHours(), alert.getMinutes()]).toEqual([true, 9, 0])
    }
  })

  it('groups by the day on the device, not by the day in UTC', () => {
    const now = new Date(2026, 10, 9, 12)
    const at = (...time: [number, number, number, number, number]) => memory({ createdAt: new Date(...time).toISOString() })
    const groups = groupByDay(
      [at(2026, 10, 9, 0, 1), at(2026, 10, 8, 23, 59), at(2026, 10, 8, 0, 0), at(2025, 10, 8, 9, 0)],
      now,
      formatDayTitle,
    )
    expect(groups.map(({ title, data }) => [title, data.length])).toEqual([
      ['Today · Monday, Nov 9', 1],
      ['Yesterday · Sunday, Nov 8', 2],
      ['Saturday, Nov 8, 2025', 1],
    ])
  })

  it('sorts what is pending, and changes it as the hours go by', () => {
    const book = due(new Date(2026, 10, 9, 14, 30))
    expect(dueGroup(book, new Date(2026, 10, 8, 23, 59))).toBe('upcoming')
    expect(dueGroup(book, new Date(2026, 10, 9, 0, 0))).toBe('today')
    expect(dueGroup(book, new Date(2026, 10, 9, 14, 30))).toBe('overdue')
    expect(dueGroup(due(null), new Date())).toBe('undated')

    const now = new Date(2026, 10, 9, 9)
    const list = [due(null), due(new Date(2026, 10, 12, 9)), book, due(new Date(2026, 10, 1, 9))]
    expect(groupByDue(list, now, en.memories.groups).map((group) => group.title)).toEqual(['Overdue', 'Today', 'Upcoming', 'No date'])
  })
})

it('writes dates for people', () => {
  const now = new Date(2026, 10, 9, 9, 41)
  expect(formatSaved(new Date(2026, 10, 8, 18, 20), now)).toBe('Nov 8 · 6:20 PM')
  expect(formatSaved(new Date(2025, 10, 8, 0, 5), now)).toBe('Nov 8, 2025 · 12:05 AM')
  expect(formatDue(new Date(2026, 10, 12, 14, 30), now)).toBe('Thu, Nov 12 · 2:30 PM')
  expect(formatDue(new Date(2027, 0, 5, 9, 0), now)).toBe('Tue, Jan 5, 2027 · 9:00 AM')
})

it('writes no time when there is none', () => {
  const now = new Date(2026, 11, 28, 10)
  const tomorrow = endOfDay(new Date(2026, 11, 29))
  expect(formatDue(tomorrow, now, false)).toBe('Tomorrow, Tue, Dec 29')
  expect(datesIn({ locale: 'es-BO', hour12: false }, es.days).formatDue(tomorrow, now, false)).toBe('Mañana, mar, 29 dic')
})

it('writes dates in Spanish, with the clock of the phone', () => {
  const now = new Date(2026, 10, 9, 9, 41)
  const spanish = datesIn({ locale: 'es-BO', hour12: false }, es.days)
  expect(spanish.formatSaved(new Date(2026, 10, 8, 18, 20), now)).toBe('8 nov · 18:20')
  expect(spanish.formatDue(new Date(2026, 10, 12, 14, 30), now)).toBe('Jue, 12 nov · 14:30')
  expect(spanish.formatDue(new Date(2026, 10, 10, 9, 0), now)).toBe('Mañana · 09:00')
  expect(spanish.formatDayTitle(new Date(2026, 10, 8, 8), now)).toBe('Ayer · domingo, 8 nov')
  expect(spanish.formatLongDay(new Date(2026, 10, 12))).toBe('Jueves, 12 de nov de 2026')
  expect(datesIn({ locale: 'es-BO', hour12: true }, es.days).formatTime(new Date(2026, 10, 8, 18, 20))).toBe('6:20 p. m.')
})

it('suggests a time that has not passed', () => {
  const suggest = (now: Date, day: Date) => formatDue(withDay(null, day, now), now)
  const today = new Date(2026, 10, 9)
  expect(suggest(new Date(2026, 10, 9, 7), today)).toBe('Today · 9:00 AM')
  expect(suggest(new Date(2026, 10, 9, 15, 20), today)).toBe('Today · 4:00 PM')
  expect(suggest(new Date(2026, 10, 9, 23, 20), today)).toBe('Today · 11:59 PM')
  expect(suggest(new Date(2026, 10, 9, 23, 20), new Date(2026, 10, 10))).toBe('Tomorrow · 9:00 AM')
})
