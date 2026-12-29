import type { Memory } from '@/domain/memory'

/*
 * Checks what arrives from the API, so that a surprise fails here with a clear
 * error and not later in a screen. Fields the app does not know are ignored.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(): never {
  throw new TypeError('Unexpected answer')
}

export const record = (value: unknown) => (isRecord(value) ? value : fail())
export const string = (value: unknown) => (typeof value === 'string' ? value : fail())
export const number = (value: unknown) => (typeof value === 'number' ? value : fail())
export const list = <T>(value: unknown, item: (value: unknown) => T): T[] =>
  Array.isArray(value) ? value.map((each) => item(each)) : fail()
export const nullable = <T>(value: unknown, parse: (value: unknown) => T): T | null =>
  value === null ? null : parse(value)
const date = (value: unknown) => (Number.isNaN(Date.parse(string(value))) ? fail() : string(value))

export function memory(value: unknown): Memory {
  const data = record(value)
  return {
    id: string(data.id),
    text: string(data.text),
    person: nullable(data.person, string),
    place: nullable(data.place, string),
    item: nullable(data.item, string),
    task: nullable(data.task, (task) => {
      const { dueAt, hasTime, completedAt } = record(task)
      const due = nullable(dueAt, date)
      // An older API does not say it: its dates always have a time.
      return { dueAt: due, hasTime: due !== null && hasTime !== false, completedAt: nullable(completedAt, date) }
    }),
    // An older API does not send them.
    photos:
      data.photos === undefined
        ? []
        : list(data.photos, (photo) => {
            const { id, url } = record(photo)
            return { id: string(id), url: string(url) }
          }),
    checklist:
      data.checklist === undefined
        ? null
        : list(data.checklist, (item) => {
            const { id, text, completedAt } = record(item)
            return { id: string(id), text: string(text), completedAt: nullable(completedAt, date) }
          }),
    // Nor this.
    mentionedDate: nullable(data.mentionedDate ?? null, (mentioned) => {
      const { at, hasTime } = record(mentioned)
      return { at: date(at), hasTime: hasTime === true }
    }),
    createdAt: date(data.createdAt),
    updatedAt: date(data.updatedAt),
  }
}
