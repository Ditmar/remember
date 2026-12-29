import { useRouter } from 'expo-router'
import { ReminderCard } from '@/design-system'
import { dueGroup } from '@/domain/lists'
import { type Memory, taskStatus } from '@/domain/memory'
import { useTexts } from '@/ui/ServicesProvider'

interface TaskCardProps {
  memory: Memory
  now: Date
  /** What it is being changed to, before the API answers. */
  changingTo?: boolean | undefined
  /** Without it, the card only opens the memory. */
  onCompletedChange?: (completed: boolean) => void
}

export function TaskCard({ memory, now, changingTo, onCompletedChange }: TaskCardProps) {
  const router = useRouter()
  const { memory: t, dates } = useTexts()
  const { id, text, task } = memory
  if (!task) return null
  const completedAt = changingTo === true ? now : task.completedAt && new Date(task.completedAt)
  const status = completedAt ? 'completed' : taskStatus(task, now)
  const due = task.dueAt ? dates.formatDue(new Date(task.dueAt), now) : t.noDate
  return (
    <ReminderCard
      text={text}
      status={status}
      when={completedAt ? dates.formatSaved(completedAt, now) : due}
      later={['upcoming', 'undated'].includes(dueGroup(memory, now))}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
      {...(onCompletedChange && { onCompletedChange })}
    />
  )
}
