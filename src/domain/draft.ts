import { type DetailName, detailNames, type Memory, type MemoryContent } from './memory'

/** What the form holds while someone writes. It is kept on the device until it is saved. */
export interface Draft {
  /** The id of the memory. It is made once, so that trying again never saves it twice. */
  id: string
  text: string
  person: string
  place: string
  item: string
  pending: boolean
  dueAt: string | null
  /** Only when editing: the memory as it was when the person started. */
  original: Memory | null
}

export type DraftErrors = Partial<Record<DetailName | 'text' | 'dueAt', string>>

export interface DraftWords {
  empty: string
  tooLong: (extra: number) => string
  pastDate: string
}

/** The same limits as the API. */
const limits = { text: 4000, detail: 120 }

export function emptyDraft(id: string): Draft {
  return { id, text: '', person: '', place: '', item: '', pending: false, dueAt: null, original: null }
}

export function draftOf(memory: Memory): Draft {
  return {
    id: memory.id,
    text: memory.text,
    person: memory.person ?? '',
    place: memory.place ?? '',
    item: memory.item ?? '',
    pending: memory.task !== null,
    dueAt: memory.task?.dueAt ?? null,
    original: memory,
  }
}

export function contentOfDraft(draft: Draft): MemoryContent {
  const detail = (value: string) => value.trim() || null
  return {
    text: draft.text.trim(),
    person: detail(draft.person),
    place: detail(draft.place),
    item: detail(draft.item),
    task: draft.pending ? { dueAt: draft.dueAt } : null,
  }
}

export function isEmptyDraft({ text, person, place, item, pending }: Draft): boolean {
  return `${text}${person}${place}${item}`.trim() === '' && !pending
}

export function checkDraft(draft: Draft, now: Date, words: DraftWords): DraftErrors {
  const content = contentOfDraft(draft)
  const errors: DraftErrors = {}
  if (!content.text) errors.text = words.empty
  else if (content.text.length > limits.text) errors.text = words.tooLong(content.text.length - limits.text)
  for (const name of detailNames) {
    const value = content[name]
    if (value && value.length > limits.detail) errors[name] = words.tooLong(value.length - limits.detail)
  }
  const dueAt = content.task?.dueAt
  // A date that has passed is fine if it was already there.
  if (dueAt && new Date(dueAt) <= now && dueAt !== draft.original?.task?.dueAt) errors.dueAt = words.pastDate
  return errors
}
