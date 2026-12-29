/** A memory as the API returns it. Dates are ISO strings, in UTC. */
export interface Memory {
  id: string
  /** The person's own words. Never rewritten. */
  text: string
  person: string | null
  place: string | null
  item: string | null
  task: Task | null
  /** The oldest first. */
  photos: Photo[]
  createdAt: string
  /** Sent back exactly as received when editing. */
  updatedAt: string
}

export interface Photo {
  id: string
  /** It works for an hour, and does not change during that hour. */
  url: string
}

/** The same limit as the API. */
export const MAX_PHOTOS = 4

export interface Task {
  dueAt: string | null
  completedAt: string | null
}

/** What a person can write. */
export interface MemoryContent {
  text: string
  person: string | null
  place: string | null
  item: string | null
  task: { dueAt: string | null } | null
}

export type MemoryChanges = Partial<MemoryContent>

export const detailNames = ['person', 'place', 'item'] as const
/** The ones the form offers. An item saved before can still be changed. */
export const offeredDetails: readonly DetailName[] = ['person', 'place']
export type DetailName = (typeof detailNames)[number]

export type TaskStatus = 'pending' | 'overdue' | 'completed'

export function taskStatus(task: Task, now: Date): TaskStatus {
  if (task.completedAt) return 'completed'
  return task.dueAt && new Date(task.dueAt) <= now ? 'overdue' : 'pending'
}

/** The part of a memory that people write. */
export function contentOf({ text, person, place, item, task }: Memory): MemoryContent {
  return { text, person, place, item, task: task && { dueAt: task.dueAt } }
}

/** Only what differs, so that nothing else is overwritten on the server. */
export function changesBetween(before: MemoryContent, after: MemoryContent): MemoryChanges {
  const changes: MemoryChanges = {}
  if (after.text !== before.text) changes.text = after.text
  for (const name of detailNames) {
    if (after[name] !== before[name]) changes[name] = after[name]
  }
  const sameTask =
    before.task && after.task ? sameInstant(before.task.dueAt, after.task.dueAt) : before.task === after.task
  if (!sameTask) changes.task = after.task
  return changes
}

export const hasChanges = (changes: MemoryChanges) => Object.keys(changes).length > 0

function sameInstant(a: string | null, b: string | null): boolean {
  return a === b || (a !== null && b !== null && Date.parse(a) === Date.parse(b))
}
