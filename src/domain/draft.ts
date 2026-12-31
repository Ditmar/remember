import { type ChecklistEntry, entriesOf, MAX_ITEM_TEXT, MAX_ITEMS } from './checklist'
import { endOfDay, withDay } from './dates'
import type { MemoryDocument } from './facts'
import { type DetailName, detailNames, type Due, type Memory, type MemoryContent, type NoteDate, placementOf } from './memory'
import { type Repeat, ruleOf } from './repeat'
import { type Audience, EVERYONE, isSamePlacement, type Placement } from './space'

/** Instead of the space, when nobody can tell where it goes: the person says it. */
export const ASK = 'ask'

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
  /** It is done again on some days, from that date on. */
  repeat?: Repeat | null | undefined
  /** The day that the words are about, as the API read them. It goes with those words only. */
  mentionedDate?: NoteDate | null | undefined
  /** Those without words are not saved. */
  checklist: ChecklistEntry[]
  /** The saved ones and the new ones, in order. */
  photos: DraftPhoto[]
  /** The saved ones and the new ones, in order. */
  documents: DraftDocument[]
  /** Where it is saved: the id of a space, null for the personal one, or `ASK`. */
  space: string | null
  /** Who sees it there. It says nothing in the personal one. */
  audience: Audience
  /** The customer that a new one is about. */
  customerId?: string | undefined
  /** Only when editing: the memory as it was when the person started. */
  original: Memory | null
}

export interface DraftPhoto {
  /** Made once in the app, so that sending it again never adds it twice. */
  id: string
  /** Where to see it: on the device while it is new, the API once it is saved. */
  uri: string
}

/** A PDF or an audio. */
export interface DraftDocument {
  id: string
  name: string
  /** Such as `application/pdf`. Only while it is new. */
  type: string | null
  /** On the device, only while it is new. */
  uri: string | null
}

/** `checklist` is about the whole list, and `checklist.<id>` about one item. */
export type DraftErrors = Partial<
  Record<DetailName | 'text' | 'dueAt' | 'space' | 'audience' | 'checklist' | `checklist.${string}`, string>
>

export interface DraftWords {
  empty: string
  tooLong: (extra: number) => string
  pastDate: string
  tooManyItems: (most: number) => string
  noSpace: string
  noPeople: string
}

/** The same limits as the API. */
const limits = { text: 4000, detail: 120 }

export function emptyDraft(id: string, start: Partial<Pick<Draft, 'space' | 'item' | 'customerId' | 'pending'>> = {}): Draft {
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
    documents: [],
    space: null,
    audience: EVERYONE,
    original: null,
    ...start,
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
    documents: memory.documents.map(draftDocument),
    ...placementOf(memory),
    original: memory,
  }
}

const draftDocument = ({ id, name }: MemoryDocument): DraftDocument => ({ id, name: name ?? '', type: null, uri: null })

/** What a draft holds for a date. */
export const dueOf = (task: Due | null): Due =>
  task?.dueAt ? { dueAt: task.dueAt, hasTime: task.hasTime, repeat: task.repeat ? ruleOf(task.repeat) : undefined } : { dueAt: null, hasTime: true, repeat: undefined }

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
export function abilitiesOf({ original, checklist, dueAt, hasTime, repeat }: Draft, offered: boolean, offersSeries = false) {
  const known = original === null || original.checklist !== null
  const isDay = (due: Due | null | undefined) => Boolean(due?.dueAt && !due.hasTime)
  return {
    checklist: known && (offered || checklist.length > 0 || Boolean(original?.checklist?.length)),
    dayOnly: known && (offered || isDay({ dueAt, hasTime }) || isDay(original?.task)),
    repeat: offersSeries || Boolean(repeat || original?.task?.repeat),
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

/** The same, of its documents. */
export function documentChanges({ documents, original }: Draft): { added: { id: string; name: string; type: string; uri: string }[]; removed: string[] } {
  const kept = new Set(documents.map(({ id }) => id))
  return {
    added: documents.flatMap(({ id, name, type, uri }) =>
      uri === null || type === null || original?.documents.some((one) => one.id === id) ? [] : [{ id, name, type, uri }]),
    removed: (original?.documents ?? []).filter(({ id }) => !kept.has(id)).map(({ id }) => id),
  }
}

export const hasFileChanges = (draft: Draft) =>
  [photoChanges(draft), documentChanges(draft)].some(({ added, removed }) => added.length > 0 || removed.length > 0)

export const placementOfDraft = ({ space, audience }: Draft): Placement => ({ space, audience: space === null ? EVERYONE : audience })

/** Whether it goes to another place, or others will see it. */
export const isMoved = (draft: Draft): boolean =>
  draft.original !== null && !isSamePlacement(placementOf(draft.original), placementOfDraft(draft))

/** A draft kept on the device, maybe by an app from before photos, lists or dates without a time. */
export function restoredDraft(kept: Draft): Draft {
  const saved = kept.original
  const original = saved && {
    ...saved,
    photos: saved.photos ?? [],
    // That app did not know if the memory had a list. So it is neither shown nor sent, and stays as it is.
    checklist: saved.checklist ?? null,
    mentionedDate: saved.mentionedDate ?? null,
    shared: saved.shared ?? null,
    documents: saved.documents ?? [],
    facts: saved.facts ?? [],
    warranty: saved.warranty ?? null,
    conflicts: saved.conflicts ?? [],
    task: saved.task && { ...saved.task, hasTime: saved.task.hasTime ?? saved.task.dueAt !== null },
  }
  return {
    ...kept,
    writtenAt: kept.writtenAt ?? null,
    hasTime: kept.hasTime ?? true,
    checklist: kept.checklist ?? [],
    photos: kept.photos ?? original?.photos.map(({ id, url }) => ({ id, uri: url })) ?? [],
    documents: kept.documents ?? original?.documents.map(draftDocument) ?? [],
    // An app from before spaces only had the personal one.
    space: kept.space ?? null,
    audience: kept.audience ?? EVERYONE,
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
    task: draft.pending ? { dueAt: draft.dueAt, hasTime: draft.dueAt !== null && draft.hasTime, ...(draft.dueAt && draft.repeat && { repeat: ruleOf(draft.repeat) }) } : null,
    checklist: draft.checklist
      .map(({ id, text, completed }) => ({ id, text: text.trim(), completed }))
      .filter(({ text }) => text !== ''),
  }
}

export function isEmptyDraft({ text, person, place, item, pending, photos, documents, checklist }: Draft): boolean {
  const written = [text, person, place, item, ...checklist.map((entry) => entry.text)].join('')
  return written.trim() === '' && !pending && photos.length === 0 && documents.length === 0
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
  if (draft.space === ASK) errors.space = words.noSpace
  else if (draft.space !== null && draft.audience.visibility === 'selected' && draft.audience.with.length === 0) errors.audience = words.noPeople
  if (content.checklist.length > MAX_ITEMS) errors.checklist = words.tooManyItems(MAX_ITEMS)
  const dueAt = content.task?.dueAt
  // A date that has passed is fine if it was already there.
  if (dueAt && new Date(dueAt) <= now && dueAt !== draft.original?.task?.dueAt) errors.dueAt = words.pastDate
  return errors
}
