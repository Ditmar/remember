/** Something known of a memory besides its words. Only a confirmed one is certain. */
export interface Fact {
  id: string
  /** Such as `purchase_date`. The API may add others. */
  kind: string
  value: string
  status: 'extracted' | 'inferred' | 'confirmed'
  source: { type: 'text' | 'photo' | 'document' | 'audio' | 'person'; page: number | null; quote: string | null }
}

export interface Warranty {
  /** The last day, as 2028-01-03. */
  until: string | null
  certain: boolean
  missing: 'purchase_date' | null
}

export interface Reading {
  status: 'waiting' | 'done' | 'failed'
  reason: string | null
}

/** A PDF or an audio. */
export interface MemoryDocument {
  id: string
  kind: 'document' | 'audio'
  name: string | null
  pages: number | null
  seconds: number | null
  /** It works for an hour or two. */
  url: string
  /** Null if nobody asked for it to be read. */
  reading: Reading | null
}

/** The same limit as the API. */
export const MAX_DOCUMENTS = 4

/** What people can say of a thing by hand. */
export const sayableKinds = ['purchase_date', 'warranty_months', 'warranty_until', 'store', 'brand', 'model', 'serial_number', 'total'] as const
export type SayableKind = (typeof sayableKinds)[number]
export const isDay = (kind: string): boolean => kind === 'purchase_date' || kind === 'warranty_until'

/** 2028-01-03 is that day here, whatever the time zone. */
export function dayOf(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year!, month! - 1, day)
}

export const valueOfDay = (day: Date): string =>
  [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-')

/** What someone wrote, as the API keeps it. Null if it makes no sense. */
export function valueToSay(kind: SayableKind, written: string): string | null {
  const text = written.trim()
  if (kind === 'warranty_months') return /^[1-9]\d{0,2}$/.test(text) ? text : null
  if (kind === 'total') {
    const found = /^(\d{1,12})(?:[.,](\d{1,2}))?(?: ?([a-z]{3}))?$/i.exec(text)
    return found && `${found[1]}${found[2] ? `.${found[2]}` : ''}${found[3] ? ` ${found[3].toUpperCase()}` : ''}`
  }
  return text !== '' && text.length <= 120 ? text : null
}
