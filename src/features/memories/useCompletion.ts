import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, explain, hasCode } from '@/domain/errors'
import type { Memory } from '@/domain/memory'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { rememberChange } from './queries'

/**
 * Marks to-dos as done, or pending again. In a list the card may go away, so a
 * message says what happened and lets people undo it.
 */
export function useCompletion({ announce = true } = {}) {
  const { memories } = useServices()
  const { show } = useSnackbar()
  const { memory: t, errors, dates } = useTexts()
  const client = useQueryClient()
  const [changing, setChanging] = useState<Readonly<Record<string, boolean>>>({})

  async function setCompleted(memory: Pick<Memory, 'id' | 'task'>, completed: boolean): Promise<void> {
    const { id, task } = memory
    if (id in changing) return
    setChanging((current) => ({ ...current, [id]: completed }))
    try {
      const saved = await memories.setCompleted(id, completed, task?.repeat ? task.dueAt : null)
      await rememberChange(client, saved)
      // Of a series, it is still pending: without a message, nobody would know that it was done.
      const next = completed && !saved.task?.completedAt ? saved.task : null
      if (!announce && !next) return
      show({
        tone: 'success',
        message: next?.dueAt ? t.completedOne(dates.formatDue(new Date(next.dueAt), new Date(), next.hasTime)) : completed ? t.completed : t.pendingAgain,
        ...(completed && { action: { label: t.undo, onPress: () => void setCompleted({ id, task: null }, false) } }),
      })
    } catch (error) {
      // If the session ended, the app is already asking to sign in.
      if (error instanceof ApiError && !hasCode(error, 'unauthenticated')) {
        show({ tone: 'error', message: `${t.notChanged} ${explain(error, errors)}` })
      }
    } finally {
      setChanging(({ [id]: _, ...others }) => others)
    }
  }

  return { setCompleted, changing }
}
