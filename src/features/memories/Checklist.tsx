import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { ChecklistItem, makeStyles, Text } from '@/design-system'
import type { ChecklistItem as Item } from '@/domain/checklist'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import type { useInOrder } from '@/ui/useInOrder'
import { refreshMemory, rememberChange } from './queries'

interface ChecklistProps {
  memoryId: string
  items: readonly Item[]
  /** Shared with the rest of the screen: every change of the same memory waits for the one before. */
  inOrder: ReturnType<typeof useInOrder>
}

/** The list of a memory, to check things off one by one. */
export function Checklist({ memoryId, items, inOrder }: ChecklistProps) {
  const styles = useStyles()
  const { memories } = useServices()
  const { show } = useSnackbar()
  const { memory: t, errors } = useTexts()
  const client = useQueryClient()
  /** What each one is being changed to, before the API answers. */
  const [changing, setChanging] = useState<Readonly<Record<string, boolean>>>({})
  const isDone = ({ id, completedAt }: Item) => changing[id] ?? completedAt !== null

  async function setCompleted({ id }: Item, completed: boolean): Promise<void> {
    if (id in changing) return
    setChanging((current) => ({ ...current, [id]: completed }))
    try {
      await inOrder(async () => rememberChange(client, await memories.setItemCompleted(memoryId, id, completed)))
    } catch (error) {
      // If the session ended, the app is already asking to sign in.
      if (error instanceof ApiError && !hasCode(error, 'unauthenticated')) {
        show({ tone: 'error', message: `${t.notChanged} ${explain(error, errors)}` })
        // Someone removed it on another device.
        if (hasCode(error, 'not_found')) void refreshMemory(client, memoryId)
      }
    } finally {
      setChanging(({ [id]: _, ...others }) => others)
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text variant="labelStrong" heading={2} style={styles.title}>
          {t.list.title}
        </Text>
        <Text variant="auxiliaryMedium" color="muted" aria-live="polite">
          {t.list.done(items.filter(isDone).length, items.length)}
        </Text>
      </View>
      {items.map((item) => (
        <ChecklistItem
          key={item.id}
          text={item.text}
          checked={isDone(item)}
          onCheckedChange={(completed) => void setCompleted(item, completed)}
        />
      ))}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, elevation }) => ({
  card: {
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.subtle,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing[12], paddingBottom: spacing[4] },
  title: { flex: 1 },
}))
