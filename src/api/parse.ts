import type { Fact, Warranty } from '@/domain/facts'
import type { Memory } from '@/domain/memory'
import { type Repeat, type Rule, weekdays } from '@/domain/repeat'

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
const optional = <T>(value: unknown, parse: (value: unknown) => T): T | null => nullable(value ?? null, parse)
/** One of those that this version knows. Another one is an error. */
export const oneOf = <T extends string>(...known: T[]) => (value: unknown): T => known.find((one) => one === value) ?? fail()
const date = (value: unknown) => (Number.isNaN(Date.parse(string(value))) ? fail() : string(value))

export function rule(value: unknown): Rule {
  const { days, until } = record(value)
  return { days: list(days, oneOf(...weekdays)), until: string(until) }
}

/** An older API, or something that is only once, does not have it. */
export const withRepeat = <T extends Rule>(value: unknown, parse: (value: unknown) => T): { repeat?: T } =>
  value == null ? {} : { repeat: parse(value) }

export function repeat(value: unknown): Repeat {
  const { timeZone, upcoming } = record(value)
  return { ...rule(value), timeZone: string(timeZone), ...(upcoming !== undefined && { upcoming: list(upcoming, date) }) }
}

function fact(value: unknown): Fact {
  const { id, kind, value: what, status, source } = record(value)
  const { type, page, quote } = record(source)
  return {
    id: string(id),
    kind: string(kind),
    value: string(what),
    status: oneOf('extracted', 'inferred', 'confirmed')(status),
    source: { type: oneOf('text', 'photo', 'document', 'audio', 'person')(type), page: nullable(page, number), quote: nullable(quote, string) },
  }
}

export function warranty(value: unknown): Warranty {
  const { until, certain, missing } = record(value)
  return { until: nullable(until, string), certain: certain === true, missing: missing === 'purchase_date' ? missing : null }
}

export function memory(value: unknown): Memory {
  const data = record(value)
  return {
    id: string(data.id),
    text: string(data.text),
    person: nullable(data.person, string),
    place: nullable(data.place, string),
    item: nullable(data.item, string),
    task: nullable(data.task, (task) => {
      const { dueAt, hasTime, completedAt, repeat: series } = record(task)
      const due = nullable(dueAt, date)
      // An older API does not say it: its dates always have a time.
      return { dueAt: due, hasTime: due !== null && hasTime !== false, completedAt: nullable(completedAt, date), ...withRepeat(series, repeat) }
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
    shared: optional(data.shared, (value) => {
      const shared = record(value)
      return {
        spaceId: string(shared.spaceId),
        authorId: string(shared.authorId),
        visibility: oneOf('space', 'selected', 'private')(shared.visibility),
        // Only who wrote it knows.
        with: shared.with === undefined ? [] : list(shared.with, string),
        until: nullable(shared.until, date),
      }
    }),
    ...(typeof data.customerId === 'string' && { customerId: data.customerId }),
    documents: list(data.documents ?? [], (value) => {
      const document = record(value)
      return {
        id: string(document.id),
        kind: oneOf('document', 'audio')(document.kind),
        name: nullable(document.name, string),
        pages: nullable(document.pages, number),
        seconds: nullable(document.seconds, number),
        url: string(document.url),
        reading: optional(document.reading, (reading) => {
          const { status, reason } = record(reading)
          return { status: oneOf('waiting', 'done', 'failed')(status), reason: nullable(reason, string) }
        }),
      }
    }),
    facts: list(data.facts ?? [], fact),
    warranty: optional(data.warranty, warranty),
    conflicts: list(data.conflicts ?? [], string),
    createdAt: date(data.createdAt),
    updatedAt: date(data.updatedAt),
  }
}
