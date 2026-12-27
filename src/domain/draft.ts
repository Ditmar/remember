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
  /** The saved ones and the new ones, in order. */
  photos: DraftPhoto[]
  /** Only when editing: the memory as it was when the person started. */
  original: Memory | null
}

export interface DraftPhoto {
  /** Made once in the app, so that sending it again never adds it twice. */
  id: string
  /** Where to see it: on the device while it is new, the API once it is saved. */
  uri: string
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
  return { id, text: '', person: '', place: '', item: '', pending: false, dueAt: null, photos: [], original: null }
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
    photos: memory.photos.map(({ id, url }) => ({ id, uri: url })),
    original: memory,
  }
}

/** What has to be sent: the photos that were added, and the ids of those that were removed. */
export function photoChanges({ photos, original }: Draft): { added: DraftPhoto[]; removed: string[] } {
  const saved = original?.photos ?? []
  const kept = new Set(photos.map(({ id }) => id))
  return {
    added: photos.filter(({ id }) => !saved.some((photo) => photo.id === id)),
    removed: saved.filter(({ id }) => !kept.has(id)).map(({ id }) => id),
  }
}

export const hasPhotoChanges = (draft: Draft) => {
  const { added, removed } = photoChanges(draft)
  return added.length > 0 || removed.length > 0
}

/** Drafts kept by an app from before photos. */
export function withPhotos(draft: Draft): Draft {
  const original = draft.original && { ...draft.original, photos: draft.original.photos ?? [] }
  return { ...draft, photos: draft.photos ?? original?.photos.map(({ id, url }) => ({ id, uri: url })) ?? [], original }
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

export function isEmptyDraft({ text, person, place, item, pending, photos }: Draft): boolean {
  return `${text}${person}${place}${item}`.trim() === '' && !pending && photos.length === 0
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
