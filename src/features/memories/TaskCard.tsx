import { useRouter } from 'expo-router'
import { ReminderCard } from '@/design-system'
import { dueGroup } from '@/domain/lists'
import { type Memory, taskStatus } from '@/domain/memory'
import { daysText } from '@/domain/repeat'
import { useTexts } from '@/ui/ServicesProvider'

interface TaskCardProps {
  memory: Memory
  now: Date
  /** What it is being changed to, before the API answers. */
  changingTo?: boolean | undefined
  /** Without it, the card only opens the memory. */
  onCompletedChange?: (completed: boolean) => void
  /** Without a date of its own, says the one of its words. */
  showMentioned?: boolean
}

export function TaskCard({ memory, now, changingTo, onCompletedChange, showMentioned = false }: TaskCardProps) {
  const router = useRouter()
  const { memory: t, repeat, dates } = useTexts()
  const { id, text, task, mentionedDate } = memory
  if (!task) return null
  const completedAt = changingTo === true ? now : task.completedAt && new Date(task.completedAt)
  const status = completedAt ? 'completed' : taskStatus(task, now)
  const date = task.dueAt || !showMentioned ? null : mentionedDate
  const due = task.dueAt
    ? dates.formatDue(new Date(task.dueAt), now, task.hasTime)
    : date
      ? dates.formatDue(new Date(date.at), now, date.hasTime)
      : t.noDate
  return (
    <ReminderCard
      text={text}
      status={status}
      when={completedAt ? dates.formatSaved(completedAt, now) : task.repeat ? `${due} · ${daysText(task.repeat.days, repeat)}` : due}
      later={['upcoming', 'undated'].includes(dueGroup(memory, now))}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
      {...(onCompletedChange && { onCompletedChange })}
    />
  )
}
