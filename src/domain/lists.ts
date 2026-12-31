import { atTime, isSameDay } from './dates'
import { datesOf, type Memory, taskStatus } from './memory'

export interface Group {
  key: string
  title: string
  data: Memory[]
}

/** One group per day. The memories come newest first. */
export function groupByDay(
  memories: readonly Memory[],
  now: Date,
  titleOf: (day: Date, now: Date) => string,
): Group[] {
  const groups: Group[] = []
  let current: Date | undefined
  for (const memory of memories) {
    const saved = new Date(memory.createdAt)
    if (!current || !isSameDay(current, saved)) {
      groups.push({ key: memory.id, title: titleOf(saved, now), data: [] })
      current = saved
    }
    groups.at(-1)?.data.push(memory)
  }
  return groups
}

export type DueGroup = 'overdue' | 'today' | 'upcoming' | 'undated'

export function dueGroup({ task }: Memory, now: Date): DueGroup {
  if (!task?.dueAt) return 'undated'
  if (taskStatus(task, now) === 'overdue') return 'overdue'
  return isSameDay(new Date(task.dueAt), now) ? 'today' : 'upcoming'
}

const dueGroups: DueGroup[] = ['overdue', 'today', 'upcoming', 'undated']

/** Only the groups that have something. Each one keeps the order it came in. */
export function groupByDue(memories: readonly Memory[], now: Date, titles: Record<DueGroup, string>): Group[] {
  return dueGroups
    .map((key) => ({ key, title: titles[key], data: memories.filter((memory) => dueGroup(memory, now) === key) }))
    .filter((group) => group.data.length > 0)
}

export const isDueOn = ({ task }: Memory, day: Date): boolean =>
  task !== null && datesOf(task).some((date) => isSameDay(new Date(date), day))

export type DayMark = Exclude<DueGroup, 'undated'>

/** What each day has, by the time at which it starts. A day with something overdue says that first. */
export function markDays(memories: readonly Memory[], now: Date): Map<number, DayMark> {
  const marks = new Map<number, DayMark>()
  for (const memory of memories) {
    const group = dueGroup(memory, now)
    if (group === 'undated' || !memory.task?.dueAt) continue
    for (const date of datesOf(memory.task)) {
      const day = atTime(new Date(date), 0, 0).getTime()
      const mark = date === memory.task.dueAt ? group : isSameDay(new Date(date), now) ? 'today' : 'upcoming'
      if (marks.get(day) !== 'overdue') marks.set(day, mark)
    }
  }
  return marks
}
