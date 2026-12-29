import { type ChecklistEntry, entriesOf, MAX_ITEM_TEXT, MAX_ITEMS } from './checklist'
import { endOfDay, withDay } from './dates'
import { type DetailName, detailNames, type Due, type Memory, type MemoryContent } from './memory'

/** What the form holds while someone writes. It is kept on the device until it is saved. */
export interface Draft {
  /** The id of the memory. It is made once, so that trying again never saves it twice. */
  id: string
  text: string
  /** When the words were last changed: a draft that waits until tomorrow still says what "tomorrow" was. Null if they were not. */
  writtenAt: string | null
  person: string
  place: string
  item: string
  pending: boolean
  dueAt: string | null
  /** Whether the date has a time. True until there is one, because that is how it starts. */
  hasTime: boolean
  /** Those without words are not saved. */
  checklist: ChecklistEntry[]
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

/** `checklist` is about the whole list, and `checklist.<id>` about one item. */
export type DraftErrors = Partial<
  Record<DetailName | 'text' | 'dueAt' | 'checklist' | `checklist.${string}`, string>
>

export interface DraftWords {
  empty: string
  tooLong: (extra: number) => string
  pastDate: string
  tooManyItems: (most: number) => string
}

/** The same limits as the API. */
const limits = { text: 4000, detail: 120 }

export function emptyDraft(id: string): Draft {
  return {
    id,
    text: '',
    writtenAt: null,
    person: '',
    place: '',
    item: '',
    pending: false,
    dueAt: null,
    hasTime: true,
    checklist: [],
    photos: [],
    original: null,
  }
}

export function draftOf(memory: Memory): Draft {
  return {
    id: memory.id,
    text: memory.text,
    writtenAt: null,
    person: memory.person ?? '',
    place: memory.place ?? '',
    item: memory.item ?? '',
    pending: memory.task !== null,
    ...dueOf(memory.task),
    checklist: entriesOf(memory.checklist ?? []),
    photos: memory.photos.map(({ id, url }) => ({ id, uri: url })),
    original: memory,
  }
}

/** What a draft holds for a date. */
export const dueOf = (task: Due | null): Due =>
  task?.dueAt ? { dueAt: task.dueAt, hasTime: task.hasTime } : { dueAt: null, hasTime: true }

/** The date on another day. The first time it gets a time that has not passed; without a time, it lasts the whole day. */
export function moveDue({ dueAt, hasTime }: Due, day: Date, now: Date): Due {
  const date = hasTime ? withDay(dueAt ? new Date(dueAt) : null, day, now) : endOfDay(day)
  return { dueAt: date.toISOString(), hasTime }
}

/**
 * Which of the things that an older API refuses can be used in a draft. New
 * ones are only `offered` while their flag is on; what is already there can
 * always be seen, changed and removed.
 */
export function abilitiesOf({ original, checklist, dueAt, hasTime }: Draft, offered: boolean) {
  const known = original === null || original.checklist !== null
  const isDay = (due: Due | null | undefined) => Boolean(due?.dueAt && !due.hasTime)
  return {
    checklist: known && (offered || checklist.length > 0 || Boolean(original?.checklist?.length)),
    dayOnly: known && (offered || isDay({ dueAt, hasTime }) || isDay(original?.task)),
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

/** A draft kept on the device, maybe by an app from before photos, lists or dates without a time. */
export function restoredDraft(kept: Draft): Draft {
  const saved = kept.original
  const original = saved && {
    ...saved,
    photos: saved.photos ?? [],
    // That app did not know if the memory had a list. So it is neither shown nor sent, and stays as it is.
    checklist: saved.checklist ?? null,
    mentionedDate: saved.mentionedDate ?? null,
    task: saved.task && { ...saved.task, hasTime: saved.task.hasTime ?? saved.task.dueAt !== null },
  }
  return {
    ...kept,
    writtenAt: kept.writtenAt ?? null,
    hasTime: kept.hasTime ?? true,
    checklist: kept.checklist ?? [],
    photos: kept.photos ?? original?.photos.map(({ id, url }) => ({ id, uri: url })) ?? [],
    original,
  }
}

export function contentOfDraft(draft: Draft): MemoryContent {
  const detail = (value: string) => value.trim() || null
  return {
    text: draft.text.trim(),
    person: detail(draft.person),
    place: detail(draft.place),
    item: detail(draft.item),
    task: draft.pending ? { dueAt: draft.dueAt, hasTime: draft.dueAt !== null && draft.hasTime } : null,
    checklist: draft.checklist
      .map(({ id, text, completed }) => ({ id, text: text.trim(), completed }))
      .filter(({ text }) => text !== ''),
  }
}

export function isEmptyDraft({ text, person, place, item, pending, photos, checklist }: Draft): boolean {
  const written = [text, person, place, item, ...checklist.map((entry) => entry.text)].join('')
  return written.trim() === '' && !pending && photos.length === 0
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
  for (const { id, text } of content.checklist) {
    if (text.length > MAX_ITEM_TEXT) errors[`checklist.${id}`] = words.tooLong(text.length - MAX_ITEM_TEXT)
  }
  if (content.checklist.length > MAX_ITEMS) errors.checklist = words.tooManyItems(MAX_ITEMS)
  const dueAt = content.task?.dueAt
  // A date that has passed is fine if it was already there.
  if (dueAt && new Date(dueAt) <= now && dueAt !== draft.original?.task?.dueAt) errors.dueAt = words.pastDate
  return errors
}
