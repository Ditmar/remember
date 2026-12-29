import type { CreatedMemory, MemoriesApi } from '@/api/memories'
import { mergeChecklists } from '@/domain/checklist'
import { contentOfDraft, type Draft, type DraftPhoto, dueOf, photoChanges } from '@/domain/draft'
import { hasCode } from '@/domain/errors'
import { changesBetween, contentOf, hasChanges, type Memory } from '@/domain/memory'

export type SaveResult = SavedDraft | { conflict: Memory }

export interface SavedDraft extends CreatedMemory {
  /** New photos that were no longer on the device, so they could not be sent. */
  lost: number
}

/** Gives the bytes of a photo on the device. */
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
  if (added.length === 0 && removed.length === 0) return { ...result, lost: 0 }

  const { id } = result.saved
  for (const photoId of removed) {
    await memories.removePhoto(id, photoId).catch((error: unknown) => {
      // Someone removed it before: that is what was wanted.
      if (!hasCode(error, 'not_found')) throw error
    })
  }
  let lost = 0
  for (const photo of added) {
    const bytes = await readOrNull(read, photo)
    if (bytes) await memories.addPhoto(id, photo.id, bytes)
    else lost += 1
  }
  // Reading it again brings no suggestions: those that came on saving still count if the words are the same.
  const saved = await memories.get(id)
  return { saved, suggestions: saved.text === result.saved.text ? result.suggestions : [], lost }
}

async function saveText(memories: MemoriesApi, draft: Draft): Promise<CreatedMemory | { conflict: Memory }> {
  const content = contentOfDraft(draft)
  const writtenAt = draft.writtenAt ? new Date(draft.writtenAt) : new Date()
  if (!draft.original) return memories.create(draft.id, content, writtenAt)

  const { id, updatedAt } = draft.original
  const changes = changesBetween(contentOf(draft.original), content)
  if (!hasChanges(changes)) return unsuggested(draft.original)
  try {
    return unsuggested(await memories.edit(id, changes, updatedAt, { before: draft.original, at: writtenAt }))
  } catch (error) {
    if (!hasCode(error, 'conflict')) throw error
    const latest = await memories.get(id)
    // An earlier try did arrive, although its answer got lost.
    return hasChanges(changesBetween(contentOf(latest), content)) ? { conflict: latest } : unsuggested(latest)
  }
}

/** Only new memories bring suggestions. */
const unsuggested = (saved: Memory): CreatedMemory => ({ saved, suggestions: [] })

/** The phone may have cleared it, if the draft waited for a long time. */
async function readOrNull(read: ReadPhoto, { uri }: DraftPhoto): Promise<Uint8Array | null> {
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
  return {
    ...draft,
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
    original: latest,
  }
}
