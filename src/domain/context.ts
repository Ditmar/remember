import type { Draft } from './draft'
import type { Due, NoteDate } from './memory'
import { startingOn } from './repeat'

/** What the API read in the words of a memory that is about to be saved. */
export interface Context {
  person: string | null
  place: string | null
  item: string | null
  /** Null: it is nothing to do. */
  task: Due | null
  /** The day it is about, if it is not something to do. */
  mentionedDate: NoteDate | null
}

/** What was put in a draft, to tell the person. */
export type Added = Partial<Pick<Draft, 'person' | 'place' | 'item' | 'pending' | 'dueAt' | 'hasTime' | 'repeat'>>

/** The draft with its context. What the person wrote or chose always stays. */
export function withContext(draft: Draft, { person, place, item, task, mentionedDate }: Context, now: Date): { draft: Draft; added: Added } {
  const added: Added = {}
  if (person && !draft.person.trim()) added.person = person
  if (place && !draft.place.trim()) added.place = place
  if (item && !draft.item.trim()) added.item = item
  if (task && !draft.pending) added.pending = true
  // One that passed while it waited would stop the memory from being saved.
  if (task?.dueAt && !draft.dueAt && new Date(task.dueAt) > now) Object.assign(added, { dueAt: task.dueAt, hasTime: task.hasTime })
  // From the date that they chose, unless it is not one of those days.
  const [dueAt, hasTime] = added.dueAt ? [added.dueAt, task?.hasTime ?? true] : [draft.dueAt, draft.hasTime]
  if (task?.repeat && dueAt && !draft.repeat && startingOn({ dueAt, hasTime }, task.repeat, now).dueAt === dueAt) added.repeat = task.repeat
  return { draft: { ...draft, ...added, ...(mentionedDate && { mentionedDate }) }, added }
}

/** Of what was put in, what the person has left as it was. */
export const untouched = (draft: Draft, added: Added): Added =>
  Object.fromEntries(Object.entries(added).filter(([name, value]) => draft[name as keyof Added] === value))

/** Without what was read in other words. What the person changed since then stays. */
export function withoutAdded(draft: Draft, added: Added): Draft {
  const { person, place, item, pending, dueAt, repeat } = untouched(draft, added)
  // The days that they changed start on it.
  const removesDue = dueAt && (repeat || !draft.repeat)
  const kept = removesDue ? null : draft.dueAt
  return {
    ...draft,
    ...(person && { person: '' }),
    ...(place && { place: '' }),
    ...(item && { item: '' }),
    ...(repeat && { repeat: undefined }),
    ...(removesDue && { dueAt: null, hasTime: true }),
    // A date that they chose needs it.
    ...(pending && !kept && { pending: false }),
  }
}

/** Whether there is something left to fill in. */
export const lacksContext = ({ person, place, item, dueAt }: Draft): boolean => [person, place, item].some((detail) => !detail.trim()) || !dueAt
