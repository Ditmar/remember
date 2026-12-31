import { useState } from 'react'
import { contentOfDraft, type Draft, hasFileChanges, isEmptyDraft, isMoved } from '@/domain/draft'
import { changesBetween, contentOf, hasChanges } from '@/domain/memory'
import type { DraftKey } from '@/storage/drafts'
import { useServices } from '@/ui/ServicesProvider'

/** The text being written. Every change is kept on the device at once. */
export function useDraft(key: DraftKey, start: () => Draft) {
  const { drafts } = useServices()
  const [restored, setRestored] = useState(() => drafts.get(key) !== undefined)
  const [draft, setDraft] = useState(() => drafts.get(key) ?? start())

  function replace(next: Draft) {
    setDraft(next)
    if (isChanged(next)) drafts.set(key, next)
    else drafts.remove(key)
  }
  return {
    draft,
    /** It was left half done some other time. */
    restored,
    changed: isChanged(draft),
    replace,
    update: (changes: Partial<Draft>) =>
      replace({
        ...draft,
        ...changes,
        ...(changes.text !== undefined && changes.text !== draft.text && { writtenAt: new Date().toISOString(), mentionedDate: null }),
      }),
    discard() {
      drafts.remove(key)
      setRestored(false)
      setDraft(start())
    },
    /** Once it is saved. */
    forget: () => drafts.remove(key),
  }
}

export const isChanged = (draft: Draft): boolean =>
  draft.original === null
    ? !isEmptyDraft(draft)
    : hasChanges(changesBetween(contentOf(draft.original), contentOfDraft(draft))) || hasFileChanges(draft) || isMoved(draft)
