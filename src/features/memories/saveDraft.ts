import type { CreatedMemory, MemoriesApi } from '@/api/memories'
import { mergeChecklists } from '@/domain/checklist'
import { contentOfDraft, documentChanges, type Draft, dueOf, isMoved, photoChanges, placementOfDraft } from '@/domain/draft'
import { hasCode } from '@/domain/errors'
import { changesBetween, contentOf, hasChanges, type Memory, placementOf } from '@/domain/memory'
import { isSamePlacement } from '@/domain/space'

export type SaveResult = SavedDraft | { conflict: Memory }

export interface SavedDraft extends CreatedMemory {
  /** New photos and documents that were no longer on the device, so they could not be sent. */
  lost: number
}

/** Gives the bytes of a photo or a document on the device. */
export type ReadPhoto = (uri: string) => Promise<Uint8Array>

/**
 * Saves a new memory or the changes to one, and then its photos. A conflict
 * brings the version that got there first. Everything can be tried again with
 * the same draft: what did arrive is not repeated.
 */
export async function saveDraft(memories: MemoriesApi, draft: Draft, read: ReadPhoto): Promise<SaveResult> {
  const result = await saveText(memories, draft)
  if ('conflict' in result) return result
  const { added, removed } = photoChanges(draft)
  const documents = documentChanges(draft)
  if ([added, removed, documents.added, documents.removed].every((some) => some.length === 0)) return { ...result, lost: 0 }

  const { id } = result.saved
  const ignoreMissing = (error: unknown) => {
    // Someone removed it before: that is what was wanted.
    if (!hasCode(error, 'not_found')) throw error
  }
  for (const photoId of removed) await memories.removePhoto(id, photoId).catch(ignoreMissing)
  for (const documentId of documents.removed) await memories.removeDocument(id, documentId).catch(ignoreMissing)
  let lost = 0
  for (const photo of added) {
    const bytes = await readOrNull(read, photo)
    if (bytes) await memories.addPhoto(id, photo.id, bytes)
    else lost += 1
  }
  for (const document of documents.added) {
    const bytes = await readOrNull(read, document)
    if (bytes) await memories.addDocument(id, document, bytes)
    else lost += 1
  }
  // Reading it again brings no suggestions: those that came on saving still count if the words are the same.
  const saved = await memories.get(id)
  return { saved, suggestions: saved.text === result.saved.text ? result.suggestions : [], lost }
}

async function saveText(memories: MemoriesApi, draft: Draft): Promise<CreatedMemory | { conflict: Memory }> {
  const content = contentOfDraft(draft)
  const writtenAt = draft.writtenAt ? new Date(draft.writtenAt) : new Date()
  if (!draft.original) return memories.create(draft.id, content, writtenAt, placementOfDraft(draft), draft.customerId, draft.mentionedDate ?? null)

  const { id, updatedAt } = draft.original
  const changes = changesBetween(contentOf(draft.original), content)
  const to = placementOfDraft(draft)
  const moves = isMoved(draft)
  if (!hasChanges(changes) && !moves) return unsuggested(draft.original)
  try {
    const edited = hasChanges(changes)
      ? await memories.edit(id, changes, updatedAt, { before: draft.original, at: writtenAt })
      : draft.original
    return unsuggested(moves ? await memories.move(id, to, edited.updatedAt) : edited)
  } catch (error) {
    if (!hasCode(error, 'conflict')) throw error
    const latest = await memories.get(id)
    // An earlier try did arrive, although its answer got lost.
    if (hasChanges(changesBetween(contentOf(latest), content))) return { conflict: latest }
    // Or only a part of it.
    return unsuggested(moves && !isSamePlacement(placementOf(latest), to) ? await memories.move(id, to, latest.updatedAt) : latest)
  }
}

/** Only new memories bring suggestions. */
const unsuggested = (saved: Memory): CreatedMemory => ({ saved, suggestions: [] })

/** The phone may have cleared it, if the draft waited for a long time. */
async function readOrNull(read: ReadPhoto, { uri }: { uri: string }): Promise<Uint8Array | null> {
  try {
    return await read(uri)
  } catch {
    return null
  }
}

/** The person's changes on top of the latest version, without touching what they did not change. */
export function onTopOf(latest: Memory, draft: Draft): Draft {
  if (!draft.original) return draft
  const before = contentOf(draft.original)
  const changed = changesBetween(before, contentOfDraft(draft))
  const now = contentOf(latest)
  const { text, person, place, item, task } = { ...now, ...changed }
  const { added, removed } = photoChanges(draft)
  const documents = documentChanges(draft)
  return {
    ...draft,
    ...(!isMoved(draft) && placementOf(latest)),
    text,
    person: person ?? '',
    place: place ?? '',
    item: item ?? '',
    pending: task !== null,
    ...dueOf(task),
    checklist: changed.checklist ? mergeChecklists(before.checklist, changed.checklist, now.checklist) : now.checklist,
    photos: [
      ...latest.photos.filter(({ id }) => !removed.includes(id)).map(({ id, url }) => ({ id, uri: url })),
      // One may have arrived already, in an earlier try.
      ...added.filter(({ id }) => !latest.photos.some((photo) => photo.id === id)),
    ],
    documents: [
      ...latest.documents.filter(({ id }) => !documents.removed.includes(id)).map(({ id, name }) => ({ id, name: name ?? '', type: null, uri: null })),
      ...documents.added.filter(({ id }) => !latest.documents.some((one) => one.id === id)),
    ],
    original: latest,
  }
}
