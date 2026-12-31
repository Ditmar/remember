import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { AppHeader, Button, ConfirmationDialog, DetailChip, makeStyles, Notice, PhotoThumbnail, Text } from '@/design-system'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { alertTime, detailNames, type Memory, taskStatus } from '@/domain/memory'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useInOrder } from '@/ui/useInOrder'
import { useNow } from '@/ui/useNow'
import { useRepeatText } from '@/ui/useRepeatText'
import { useRemindersStatus } from '../reminders/useRemindersStatus'
import { AboutCustomer } from '../company/AboutCustomer'
import { DocumentList } from '../house/DocumentList'
import { FactsCard } from '../house/FactsCard'
import { SharedWith, useAbilities } from '../spaces/SharedWith'
import { Checklist } from './Checklist'
import { LoadedMemory } from './LoadedMemory'
import { forgetMemory } from './queries'
import { useCompletion } from './useCompletion'

export function MemoryScreen({ id }: { id: string }) {
  const { memory: t } = useTexts()
  return (
    <LoadedMemory id={id} title={t.title}>
      {(memory) => <Details memory={memory} />}
    </LoadedMemory>
  )
}

function Details({ memory }: { memory: Memory }) {
  const styles = useStyles()
  const router = useRouter()
  const goBack = useGoBack('/memories')
  const { setCompleted, changing } = useCompletion({ announce: false })
  const { memory: t, dates } = useTexts()
  const { id, text, task, photos, checklist, createdAt } = memory
  const inOrder = useInOrder()
  const can = useAbilities(memory)
  const factReading = useFlag('factReading')
  const documents = useFlag('documents')
  // By hand, only where it says something: the things of the house.
  const showsFacts = memory.facts.length > 0 || memory.warranty !== null || (can.edit && (documents || factReading) && memory.item !== null)
  const details = detailNames.filter((name) => memory[name])
  return (
    <AppScreen
      header={<AppHeader variant="back" title={t.title} onBack={goBack} />}
      footer={
        <>
          {task && can.edit && (
            <Button
              label={task.completedAt ? t.markPending : t.markDone}
              onPress={() => void inOrder(() => setCompleted(memory, !task.completedAt))}
              loading={id in changing}
            />
          )}
          {can.edit && (
            <Button
              variant="secondary"
              label={t.edit}
              onPress={() => router.push({ pathname: '/memory/[id]/edit', params: { id } })}
            />
          )}
          {can.delete && <DeleteButton memory={memory} />}
        </>
      }
    >
      {task && <TaskNotice task={task} isShared={memory.shared !== null} />}
      <SharedWith memory={memory} />
      {memory.customerId && memory.shared && <AboutCustomer space={memory.shared.spaceId} id={memory.customerId} opens />}
      <View style={styles.card}>
        <Text variant="auxiliary" color="muted">
          {t.savedOn(dates.formatExact(new Date(createdAt)))}
        </Text>
        <Text variant="title" selectable>
          {text}
        </Text>
      </View>
      {checklist && checklist.length > 0 && <Checklist memoryId={id} items={checklist} inOrder={inOrder} />}
      {photos.map((photo, index) => (
        <PhotoThumbnail
          key={photo.id}
          source={{ uri: photo.url }}
          label={t.photo(index + 1, photos.length)}
          style={styles.photo}
        />
      ))}
      <DocumentList memory={memory} canEdit={can.edit} />
      {details.length > 0 && (
        <View style={styles.details}>
          {details.map((name) => (
            <DetailChip key={name} kind={name} value={memory[name] ?? ''} />
          ))}
        </View>
      )}
      {showsFacts && <FactsCard memory={memory} canEdit={can.edit} />}
      <Text variant="small" color="muted">
        {t.exact}
      </Text>
    </AppScreen>
  )
}

/** Of what is shared, the phone doesn't warn: the API does. */
function TaskNotice({ task, isShared }: { task: NonNullable<Memory['task']>; isShared: boolean }) {
  const now = useNow()
  const status = useRemindersStatus()
  const { memory: t, reminders, repeat, dates } = useTexts()
  const repeatText = useRepeatText()
  const when = (date: string) => `${dates.formatLongDay(new Date(date))} · ${dates.formatTime(new Date(date))}`
  const next = !task.dueAt ? t.noDate : task.hasTime ? when(task.dueAt) : dates.formatLongDay(new Date(task.dueAt))
  const due = task.repeat ? `${next}\n${repeat.repeats(repeatText(task.repeat, now))}` : next
  // Without a time, nothing else says when the phone will warn.
  const alert = task.hasTime ? null : alertTime(task)
  const hints = reminders.dayHints
  switch (taskStatus(task, now)) {
    case 'completed':
      return <Notice tone="success" title={t.done} message={task.completedAt ? when(task.completedAt) : ''} />
    case 'overdue':
      return <Notice tone="error" title={t.overdue} message={due} />
    case 'pending':
      return (
        <>
          <Notice tone="info" icon="clock" title={t.pending} message={due} />
          {alert && status === 'on' && !isShared && (
            <Text variant="auxiliary" color="muted">
              {(alert > now ? hints.on : hints.passed)(dates.formatTime(alert))}
            </Text>
          )}
        </>
      )
  }
}

function DeleteButton({ memory: { id, text } }: { memory: Memory }) {
  const router = useRouter()
  const { memories, drafts } = useServices()
  const { show } = useSnackbar()
  const { memory: t, errors } = useTexts()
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
      show({ tone: 'success', message: t.deleted }, { onNextScreen: true })
      router.dismissTo('/memories')
      await forgetMemory(client, id)
    } catch (error) {
      if (error instanceof ApiError) setProblem(`${t.notDeleted} ${explain(error, errors)}`)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Button variant="dangerText" label={t.delete} onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title={t.confirmDelete}
        message={t.deletedForGood(text.length > 120 ? `${text.slice(0, 120).trimEnd()}…` : text)}
        warning={problem ?? t.noUndo}
        confirmLabel={deleting ? t.deleting : t.confirm}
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
  photo: { height: 260 },
}))
