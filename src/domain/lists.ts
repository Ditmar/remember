import { formatDayTitle, isSameDay } from './dates'
import { type Memory, taskStatus } from './memory'

export interface Group {
  key: string
  title: string
  data: Memory[]
}

/** One group per day. The memories come newest first. */
export function groupByDay(memories: readonly Memory[], now: Date): Group[] {
  const groups: Group[] = []
  let current: Date | undefined
  for (const memory of memories) {
    const saved = new Date(memory.createdAt)
    if (!current || !isSameDay(current, saved)) {
      groups.push({ key: memory.id, title: formatDayTitle(saved, now), data: [] })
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

const dueGroups: [DueGroup, string][] = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['undated', 'No date'],
]

/** Only the groups that have something. Each one keeps the order it came in. */
export function groupByDue(memories: readonly Memory[], now: Date): Group[] {
  return dueGroups
    .map(([key, title]) => ({ key, title, data: memories.filter((memory) => dueGroup(memory, now) === key) }))
    .filter((group) => group.data.length > 0)
}
