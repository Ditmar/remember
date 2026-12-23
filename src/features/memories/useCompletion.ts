import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, explain, hasCode } from '@/domain/errors'
import type { Memory } from '@/domain/memory'
import { useServices } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { rememberChange } from './queries'

/**
 * Marks to-dos as done, or pending again. In a list the card may go away, so a
 * message says what happened and lets people undo it.
 */
export function useCompletion({ announce = true } = {}) {
  const { memories } = useServices()
  const { show } = useSnackbar()
  const client = useQueryClient()
  const [changing, setChanging] = useState<Readonly<Record<string, boolean>>>({})

  async function setCompleted({ id }: Pick<Memory, 'id'>, completed: boolean): Promise<void> {
    if (id in changing) return
    setChanging((current) => ({ ...current, [id]: completed }))
    try {
      await rememberChange(client, await memories.setCompleted(id, completed))
      if (!announce) return
      show({
        tone: 'success',
        message: completed ? 'Done. It is no longer pending.' : 'It is pending again.',
        ...(completed && { action: { label: 'Undo', onPress: () => void setCompleted({ id }, false) } }),
      })
    } catch (error) {
      // If the session ended, the app is already asking to sign in.
      if (error instanceof ApiError && !hasCode(error, 'unauthenticated')) {
        show({ tone: 'error', message: `We could not change it. ${explain(error)}` })
      }
    } finally {
      setChanging(({ [id]: _, ...others }) => others)
    }
  }

  return { setCompleted, changing }
}
