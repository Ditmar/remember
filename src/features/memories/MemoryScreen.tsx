import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { AppHeader, Button, ConfirmationDialog, DetailChip, makeStyles, Notice, Text } from '@/design-system'
import { formatExact, formatLongDay, formatTime } from '@/domain/dates'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { detailNames, type Memory, taskStatus } from '@/domain/memory'
import { AppScreen } from '@/ui/AppScreen'
import { useServices } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useNow } from '@/ui/useNow'
import { LoadedMemory } from './LoadedMemory'
import { forgetMemory } from './queries'
import { useCompletion } from './useCompletion'

export function MemoryScreen({ id }: { id: string }) {
  return (
    <LoadedMemory id={id} title="Your memory">
      {(memory) => <Details memory={memory} />}
    </LoadedMemory>
  )
}

function Details({ memory }: { memory: Memory }) {
  const styles = useStyles()
  const router = useRouter()
  const goBack = useGoBack('/memories')
  const { setCompleted, changing } = useCompletion({ announce: false })
  const { id, text, task, createdAt } = memory
  const details = detailNames.filter((name) => memory[name])
  return (
    <AppScreen
      header={<AppHeader variant="back" title="Your memory" onBack={goBack} />}
      footer={
        <>
          {task && (
            <Button
              label={task.completedAt ? 'Mark as pending again' : 'Mark as done'}
              onPress={() => void setCompleted(memory, !task.completedAt)}
              loading={id in changing}
            />
          )}
          <Button
            variant="secondary"
            label="Edit memory"
            onPress={() => router.push({ pathname: '/memory/[id]/edit', params: { id } })}
          />
          <DeleteButton memory={memory} />
        </>
      }
    >
      {task && <TaskNotice task={task} />}
      <View style={styles.card}>
        <Text variant="auxiliary" color="muted">
          Saved on {formatExact(new Date(createdAt))}
        </Text>
        <Text variant="title" selectable>
          {text}
        </Text>
      </View>
      {details.length > 0 && (
        <View style={styles.details}>
          {details.map((name) => (
            <DetailChip key={name} kind={name} value={memory[name] ?? ''} />
          ))}
        </View>
      )}
      <Text variant="small" color="muted">
        Your words, exactly as you saved them.
      </Text>
    </AppScreen>
  )
}

function TaskNotice({ task }: { task: NonNullable<Memory['task']> }) {
  const now = useNow()
  const when = (date: string) => `${formatLongDay(new Date(date))} · ${formatTime(new Date(date))}`
  const due = task.dueAt ? when(task.dueAt) : 'No date'
  switch (taskStatus(task, now)) {
    case 'completed':
      return <Notice tone="success" title="Done" message={task.completedAt ? when(task.completedAt) : ''} />
    case 'overdue':
      return <Notice tone="error" title="Overdue" message={due} />
    case 'pending':
      return <Notice tone="info" icon="clock" title="Pending" message={due} />
  }
}

function DeleteButton({ memory: { id, text } }: { memory: Memory }) {
  const router = useRouter()
  const { memories, drafts } = useServices()
  const { show } = useSnackbar()
  const client = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function remove() {
    setDeleting(true)
    setProblem(undefined)
    try {
      await memories.remove(id).catch((error) => {
        // Someone deleted it before: that is what was wanted.
        if (!hasCode(error, 'not_found')) throw error
      })
      drafts.remove(id)
      setAsking(false)
      show({ tone: 'success', message: 'Memory deleted.' }, { onNextScreen: true })
      router.dismissTo('/memories')
      await forgetMemory(client, id)
    } catch (error) {
      if (error instanceof ApiError) setProblem(`We could not delete it. ${explain(error)}`)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Button variant="dangerText" label="Delete memory" onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title="Delete this memory?"
        message={`“${text.length > 120 ? `${text.slice(0, 120).trimEnd()}…` : text}” will be deleted for good.`}
        warning={problem ?? 'You cannot undo this.'}
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        confirming={deleting}
        onConfirm={() => void remove()}
        onCancel={() => {
          setAsking(false)
          setProblem(undefined)
        }}
      />
    </>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, elevation }) => ({
  card: {
    gap: spacing[12],
    padding: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.subtle,
  },
  details: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[8] },
}))
