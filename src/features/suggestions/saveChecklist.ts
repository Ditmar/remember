import type { MemoriesApi } from '@/api/memories'
import { type ChecklistEntry, entriesOf, mergeChecklists } from '@/domain/checklist'
import { dueOf } from '@/domain/draft'
import { hasCode } from '@/domain/errors'
import { changesBetween, contentOf, type Due, hasChanges, type Memory } from '@/domain/memory'

/** What confirming a list adds to its memory. */
export interface ListContent {
  checklist: ChecklistEntry[]
  task: Due
}

export type ListResult =
  | { saved: Memory }
  /** It changed on another device: the latest version, and the list on top of it. */
  | { conflict: Memory; list: ListContent }

interface ListToSave {
  /** The memory as the person sees it. */
  base: Memory
  content: ListContent
  /** What an earlier try sent, if nobody knows whether it arrived. */
  sent: ListContent | null
  /** The person chose or removed the date in the card. */
  isDateChosen: boolean
}

/**
 * Adds the list to its memory, once. After a conflict it looks at what is
 * saved: it may be this same list, from a try whose answer got lost.
 */
export async function saveChecklist(memories: MemoriesApi, { base, content, sent, isDateChosen }: ListToSave): Promise<ListResult> {
  try {
    return { saved: await memories.edit(base.id, content, base.updatedAt) }
  } catch (error) {
    if (!hasCode(error, 'conflict')) throw error
  }
  let latest = await memories.get(base.id)
  if (hasList(latest, content)) return { saved: latest }
  // Nobody else touched what this changes: only the earlier try did, or other details changed.
  const isFree = latest.text === base.text && (hasList(latest, listOf(base)) || (sent !== null && hasList(latest, sent)))
  if (isFree) {
    try {
      return { saved: await memories.edit(base.id, content, latest.updatedAt) }
    } catch (error) {
      if (!hasCode(error, 'conflict')) throw error
      latest = await memories.get(base.id)
    }
  }
  const list = onTopOf(latest, { base, content, sent, isDateChosen })
  return hasList(latest, list) ? { saved: latest } : { conflict: latest, list }
}

/** The list of the person with what changed elsewhere, such as an item that was checked off. */
function onTopOf(latest: Memory, { base, content, sent, isDateChosen }: ListToSave): ListContent {
  const now = listOf(latest)
  // The ids are the same only if the earlier try did arrive.
  const arrived = sent !== null && now.checklist.some(({ id }) => sent.checklist.some((entry) => entry.id === id))
  const before = arrived ? sent : listOf(base)
  const isDateNew = now.task !== null && now.task.dueAt !== null && !isSameTask(latest, before.task)
  return {
    checklist: mergeChecklists(before.checklist, content.checklist, now.checklist),
    // A date that someone chose is worth more than the one that was only read in the words.
    task: isDateNew && !isDateChosen ? dueOf(now.task) : content.task,
  }
}

const listOf = ({ checklist, task }: Memory) => ({
  checklist: entriesOf(checklist ?? []),
  task: task && { dueAt: task.dueAt, hasTime: task.hasTime, repeat: task.repeat },
})

function hasList(memory: Memory, { checklist, task }: { checklist: ChecklistEntry[]; task: Due | null }): boolean {
  const content = contentOf(memory)
  return !hasChanges(changesBetween(content, { ...content, checklist, task }))
}

function isSameTask(memory: Memory, task: Due | null): boolean {
  const content = contentOf(memory)
  return !hasChanges(changesBetween(content, { ...content, task }))
}
