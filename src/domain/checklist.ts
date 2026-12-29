/** One thing to check off in the list of a memory. */
export interface ChecklistItem {
  /** Made by the app, so that trying again never adds it twice. */
  id: string
  text: string
  completedAt: string | null
}

/** An item as people write it. The API decides when it was done. */
export interface ChecklistEntry {
  id: string
  text: string
  completed: boolean
}

/** The same limits as the API. */
export const MAX_ITEMS = 50
export const MAX_ITEM_TEXT = 120

export const entriesOf = (items: readonly ChecklistItem[]): ChecklistEntry[] =>
  items.map(({ id, text, completedAt }) => ({ id, text, completed: completedAt !== null }))

export const isSameChecklist = (a: readonly ChecklistEntry[], b: readonly ChecklistEntry[]): boolean =>
  a.length === b.length && a.every((entry, index) => isSameEntry(entry, b[index]))

const isSameEntry = (a: ChecklistEntry, b: ChecklistEntry | undefined) =>
  a.id === b?.id && a.text === b.text && a.completed === b.completed

/**
 * What the person did to a list, on top of the latest version of it: what was
 * checked off on another device meanwhile stays checked off.
 */
export function mergeChecklists(
  before: readonly ChecklistEntry[],
  mine: readonly ChecklistEntry[],
  latest: readonly ChecklistEntry[],
): ChecklistEntry[] {
  const find = (list: readonly ChecklistEntry[], id: string) => list.find((entry) => entry.id === id)
  const kept = latest.flatMap((entry) => {
    const [old, now] = [find(before, entry.id), find(mine, entry.id)]
    if (!now) return old ? [] : [entry]
    return [
      {
        id: entry.id,
        text: old && old.text === now.text ? entry.text : now.text,
        completed: old && old.completed === now.completed ? entry.completed : now.completed,
      },
    ]
  })
  // The new ones, and those deleted elsewhere that the person has changed.
  const added = mine.filter((entry) => !find(latest, entry.id) && !isSameEntry(entry, find(before, entry.id)))
  return [...kept, ...added]
}
