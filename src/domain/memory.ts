import { type ChecklistEntry, type ChecklistItem, entriesOf, isSameChecklist } from './checklist'
import { atTime } from './dates'
import type { Fact, MemoryDocument, Warranty } from './facts'
import { isSameRepeat, type Repeat, ruleOf } from './repeat'
import { type Audience, EVERYONE, type Placement } from './space'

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
  /**
   * In the order of the person. Null if the API is from before lists: it knows
   * neither them nor dates without a time, and refuses both.
   */
  checklist: ChecklistItem[] | null
  /** The day that its words are about, only to find it. Null too for memories from before the app sent it. */
  mentionedDate: NoteDate | null
  /** Null in the personal space, and from an API from before the others. */
  shared: Shared | null
  /** The customer of the company that it is about. */
  customerId?: string
  documents: MemoryDocument[]
  facts: Fact[]
  warranty: Warranty | null
  /** Kinds of facts with several values, when only one can be right. */
  conflicts: string[]
  createdAt: string
  /** Sent back exactly as received when editing. */
  updatedAt: string
}

export interface Shared extends Audience {
  spaceId: string
  /** Only they can change who sees it. */
  authorId: string
}

export const placementOf = ({ shared }: Memory): Placement =>
  shared
    ? { space: shared.spaceId, audience: { visibility: shared.visibility, with: shared.with, until: shared.until } }
    : { space: null, audience: EVERYONE }

/** Without a time, `at` is the last millisecond of the day. It is not something to do, and the phone does not warn about it. */
export interface NoteDate {
  at: string
  hasTime: boolean
}

export interface Photo {
  id: string
  /** It works for an hour, and does not change during that hour. */
  url: string
}

/** The same limit as the API. */
export const MAX_PHOTOS = 4

export interface Due {
  /** Without a time, the last millisecond of the day, so that it is not overdue before. */
  dueAt: string | null
  /** False when only the day matters, and always without a date. */
  hasTime: boolean
  /** It is done again on some days, and `dueAt` is the next one. Null only in a change: from then on it is once. */
  repeat?: Repeat | null | undefined
}

export interface Task extends Due {
  /** Of a series, when its last one was done. */
  completedAt: string | null
}

/** What a person can write. */
export interface MemoryContent {
  text: string
  person: string | null
  place: string | null
  item: string | null
  task: Due | null
  checklist: ChecklistEntry[]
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

/** When the phone warns about something with a day and no time: at nine in the morning. */
const MORNING = 9

/** When the phone warns about a to-do, whether it has passed or not. Null without a date. */
export function alertTime({ dueAt, hasTime }: Due): Date | null {
  if (!dueAt) return null
  const due = new Date(dueAt)
  return hasTime ? due : atTime(due, MORNING, 0)
}

/** The next one and, of a series, those after it that are known. */
export const datesOf = ({ dueAt, repeat }: Due): string[] => [...new Set([...(dueAt ? [dueAt] : []), ...(repeat?.upcoming ?? [])])]

/** The date a memory is about: the one of its to-do or, without it, the one that its words mention. */
export function dateOf({ task, mentionedDate }: Memory): NoteDate | null {
  return task?.dueAt ? { at: task.dueAt, hasTime: task.hasTime } : mentionedDate
}

/** The phone still has something to warn about. */
export function isToCome({ task }: Memory, now: Date): boolean {
  if (!task || task.completedAt) return false
  return datesOf(task).some((dueAt) => alertTime({ ...task, dueAt })! > now)
}

/** The part of a memory that people write. */
export function contentOf({ text, person, place, item, task, checklist }: Memory): MemoryContent {
  return {
    text,
    person,
    place,
    item,
    task: task && { dueAt: task.dueAt, hasTime: task.hasTime, ...(task.repeat && { repeat: ruleOf(task.repeat) }) },
    checklist: entriesOf(checklist ?? []),
  }
}

/** Only what differs, so that nothing else is overwritten on the server. */
export function changesBetween(before: MemoryContent, after: MemoryContent): MemoryChanges {
  const changes: MemoryChanges = {}
  if (after.text !== before.text) changes.text = after.text
  for (const name of detailNames) {
    if (after[name] !== before[name]) changes[name] = after[name]
  }
  const sameTask = before.task && after.task ? isSameDue(before.task, after.task) : before.task === after.task
  if (!sameTask) {
    // Left out, the API would keep it.
    const stops = after.task && before.task?.repeat && !after.task.repeat
    changes.task = stops ? { ...after.task!, repeat: null } : after.task
  }
  if (!isSameChecklist(before.checklist, after.checklist)) changes.checklist = after.checklist
  return changes
}

export const hasChanges = (changes: MemoryChanges) => Object.keys(changes).length > 0

function isSameDue(a: Due, b: Due): boolean {
  if (a.dueAt === null || b.dueAt === null) return a.dueAt === b.dueAt
  return Date.parse(a.dueAt) === Date.parse(b.dueAt) && a.hasTime === b.hasTime && isSameRepeat(a.repeat, b.repeat)
}
