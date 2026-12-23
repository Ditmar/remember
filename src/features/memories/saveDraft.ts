import type { MemoriesApi } from '@/api/memories'
import { contentOfDraft, type Draft } from '@/domain/draft'
import { hasCode } from '@/domain/errors'
import { changesBetween, contentOf, hasChanges, type Memory } from '@/domain/memory'

export type SaveResult = { saved: Memory } | { conflict: Memory }

/** Saves a new memory or the changes to one. A conflict brings the version that got there first. */
export async function saveDraft(memories: MemoriesApi, draft: Draft): Promise<SaveResult> {
  const content = contentOfDraft(draft)
  if (!draft.original) return { saved: await memories.create(draft.id, content) }

  const { id, updatedAt } = draft.original
  const changes = changesBetween(contentOf(draft.original), content)
  if (!hasChanges(changes)) return { saved: draft.original }
  try {
    return { saved: await memories.edit(id, changes, updatedAt) }
  } catch (error) {
    if (!hasCode(error, 'conflict')) throw error
    const latest = await memories.get(id)
    // An earlier try did arrive, although its answer got lost.
    return hasChanges(changesBetween(contentOf(latest), content)) ? { conflict: latest } : { saved: latest }
  }
}

/** The person's changes on top of the latest version, without touching what they did not change. */
export function onTopOf(latest: Memory, draft: Draft): Draft {
  if (!draft.original) return draft
  const before = contentOf(draft.original)
  const changed = changesBetween(before, contentOfDraft(draft))
  const { text, person, place, item, task } = { ...contentOf(latest), ...changed }
  return {
    ...draft,
    text,
    person: person ?? '',
    place: place ?? '',
    item: item ?? '',
    pending: task !== null,
    dueAt: task?.dueAt ?? null,
    original: latest,
  }
}
