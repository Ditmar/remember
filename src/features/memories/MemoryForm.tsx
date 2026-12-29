import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Keyboard, Platform, type TextInputInstance, type ViewInstance } from 'react-native'
import { AppHeader, Button, DatePicker, Notice, SettingRow, Text, TextArea } from '@/design-system'
import { withDay } from '@/domain/dates'
import { checkDraft, type Draft, type DraftErrors, draftOf } from '@/domain/draft'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { MAX_PHOTOS, type Memory, taskStatus } from '@/domain/memory'
import type { Texts } from '@/language/texts'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useVoice } from '../voice/useVoice'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'
import { DetailFields } from './DetailFields'
import { DateSuggestion } from './DateSuggestion'
import { DueFields } from './DueFields'
import { PhotoFields } from './PhotoFields'
import { rememberChange } from './queries'
import { onTopOf, saveDraft } from './saveDraft'
import type { useDraft } from './useDraft'

interface MemoryFormProps {
  title: string
  saveLabel: string
  form: ReturnType<typeof useDraft>
  /** Something to say above the fields. */
  children?: ReactNode
  autoFocus?: boolean
  /** Opens this at the start. */
  add?: 'photo' | 'date' | undefined
  onBack: () => void
  /** `lost`: new photos that could not be sent, because they were no longer on the device. */
  onSaved: (memory: Memory, lost: number) => void
}

type Problem = { kind: 'failed'; message: string } | { kind: 'conflict'; latest: Memory } | { kind: 'deleted' }

export function MemoryForm({ title, saveLabel, form, children, autoFocus = false, add, onBack, onSaved }: MemoryFormProps) {
  const { memories, reminders, photos, language } = useServices()
  const { form: t, errors: errorWords, dates } = useTexts()
  const client = useQueryClient()
  const now = useNow()
  const { draft, update, replace } = form
  const [errors, setErrors] = useState<DraftErrors>({})
  /** What was wrong the last time it was sent. Unlike `errors`, it does not change while the person writes. */
  const [rejected, setRejected] = useState<DraftErrors>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)
  const [addingPhoto, setAddingPhoto] = useState(add === 'photo')
  const [choosingDay, setChoosingDay] = useState(add === 'date')
  const canAddPhoto = useFlag('photos') && !addingPhoto && draft.photos.length < MAX_PHOTOS
  const onScreen = useOnScreen()
  const text = useRef<TextInputInstance>(null)
  const person = useRef<TextInputInstance>(null)
  const place = useRef<TextInputInstance>(null)
  const item = useRef<TextInputInstance>(null)
  const action = useRef<ViewInstance>(null)

  // While it saves nothing can be used, so the focus has to be placed again.
  useEffect(() => {
    if (saving) return
    const field = rejected.text ? text : rejected.person ? person : rejected.place ? place : rejected.item ? item : null
    if (field) field.current?.focus()
    else if (problem && Platform.OS === 'web') action.current?.focus()
  }, [saving, rejected, problem])

  function change(changes: Partial<Draft>) {
    update(changes)
    // What is being corrected stops being wrong.
    const corrected = Object.keys(changes)
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !corrected.includes(name))))
  }

  const voice = useVoice({ written: draft.text, onChange: (value) => change({ text: value }) })

  function reject(found: DraftErrors) {
    setErrors(found)
    setRejected(found)
  }

  async function save(current: Draft) {
    if (saving) return
    voice.cancel()
    setProblem(null)
    const found = checkDraft(current, new Date(), t.check)
    if (Object.keys(found).length > 0) return reject(found)
    reject({})
    setSaving(true)
    try {
      const result = await saveDraft(memories, current, photos.read)
      if ('conflict' in result) return setProblem({ kind: 'conflict', latest: result.conflict })
      form.forget()
      await rememberChange(client, result.saved)
      if (onScreen.current) onSaved(result.saved, result.lost)
      // The best moment to ask: it is clear what it is for.
      if (isToCome(result.saved)) void reminders.ask()
    } catch (error) {
      // If the session ended, the draft waits until the person signs in again.
      if (!(error instanceof ApiError) || hasCode(error, 'unauthenticated')) return
      if (hasCode(error, 'not_found')) return setProblem({ kind: 'deleted' })
      const photoProblem = photoMessage(error, t.photos)
      if (photoProblem) return setProblem({ kind: 'failed', message: photoProblem })
      const fields = errorsOf(error, errorWords.rejected)
      if (fields) reject(fields)
      else setProblem({ kind: 'failed', message: explain(error, errorWords) })
    } finally {
      setSaving(false)
    }
  }

  function saveMine(latest: Memory) {
    const merged = onTopOf(latest, draft)
    replace(merged)
    void save(merged)
  }

  function takeLatest(latest: Memory) {
    replace(draftOf(latest))
    setProblem(null)
    setErrors({})
  }

  function saveAsNew() {
    const copy = { ...draft, id: Crypto.randomUUID(), original: null }
    replace(copy)
    void save(copy)
  }

  return (
    <AppScreen
      header={<AppHeader variant="back" title={title} onBack={onBack} />}
      footer={
        <>
          {problem?.kind === 'failed' && (
            <Notice tone="error" title={t.notSaved} message={`${t.stillHere} ${problem.message}`} />
          )}
          {problem?.kind === 'conflict' && (
            <>
              <Notice
                tone="warning"
                title={t.conflict.title}
                message={t.conflict.message(
                  dates.formatSaved(new Date(problem.latest.updatedAt), now),
                  shorten(problem.latest.text),
                )}
              />
              <Button ref={action} label={t.conflict.mine} onPress={() => saveMine(problem.latest)} />
              <Button variant="secondary" label={t.conflict.latest} onPress={() => takeLatest(problem.latest)} />
            </>
          )}
          {problem?.kind === 'deleted' && (
            <>
              <Notice tone="warning" title={t.gone.title} message={t.gone.message} />
              <Button ref={action} label={t.gone.action} onPress={saveAsNew} />
            </>
          )}
          {(!problem || problem.kind === 'failed') && (
            <Button
              ref={action}
              label={saving ? t.saving : saveLabel}
              onPress={() => void save(draft)}
              loading={saving}
            />
          )}
        </>
      }
    >
      {children}
      <TextArea
        ref={text}
        label={t.text}
        placeholder={t.placeholder}
        helper={t.helper}
        value={draft.text}
        onChangeText={(value) => {
          // Writing takes over from speaking.
          voice.cancel()
          change({ text: value })
        }}
        {...(errors.text !== undefined && { error: errors.text })}
        disabled={saving}
        autoFocus={autoFocus}
        action={voice.available && <VoiceButton voice={voice} label={t.speak} disabled={saving} />}
      />
      <VoiceMessage voice={voice} />
      <DateSuggestion
        text={draft.text}
        dueAt={draft.dueAt}
        language={language.code()}
        writtenAt={writtenAt(draft, now)}
        now={now}
        onChoose={(dueAt) => change({ pending: true, dueAt })}
        disabled={saving}
      />
      <PhotoFields
        photos={draft.photos}
        onChange={(photos) => change({ photos })}
        adding={addingPhoto}
        onAdded={() => setAddingPhoto(false)}
        disabled={saving}
      />
      <DetailFields
        draft={draft}
        errors={errors}
        onChange={change}
        onAddPhoto={canAddPhoto ? () => setAddingPhoto(true) : undefined}
        disabled={saving}
        refs={{ person, place, item }}
      />
      <SettingRow
        title={t.pending}
        helper={t.pendingHelper}
        value={draft.pending}
        onValueChange={(pending) => {
          // Makes room for the date, which appears below.
          Keyboard.dismiss()
          change({ pending, dueAt: pending ? draft.dueAt : null })
        }}
        disabled={saving}
      />
      {draft.pending && (
        <DueFields
          dueAt={draft.dueAt}
          onChange={(dueAt) => change({ dueAt })}
          now={now}
          error={errors.dueAt}
          disabled={saving}
        />
      )}
      <DatePicker
        visible={choosingDay}
        value={draft.dueAt ? new Date(draft.dueAt) : null}
        min={now}
        onConfirm={(day) => {
          setChoosingDay(false)
          const due = draft.dueAt ? new Date(draft.dueAt) : null
          change({ pending: true, dueAt: withDay(due, day, now).toISOString() })
        }}
        onCancel={() => setChoosingDay(false)}
      />
    </AppScreen>
  )
}

export function FormTitle({ children }: { children: string }) {
  return (
    <Text variant="title" heading={2}>
      {children}
    </Text>
  )
}

/** Puts each error of the API next to its field. */
function errorsOf({ fields }: ApiError, say: (message: string) => string): DraftErrors | null {
  const { text, person, place, item, 'task.dueAt': dueAt } = fields
  const known = Object.entries({ text, person, place, item, dueAt }).flatMap(([name, message]) =>
    message === undefined ? [] : [[name, say(message)]],
  )
  return known.length > 0 ? Object.fromEntries(known) : null
}

/** The API explains these in English, and only the app knows what to do. */
function photoMessage(error: ApiError, words: Texts['form']['photos']): string | null {
  if (hasCode(error, 'too_many_photos')) return words.tooMany
  if (hasCode(error, 'feature_off')) return words.off
  if (hasCode(error, 'too_large', 'invalid_photo')) return words.failed.message
  return null
}

/** "Tomorrow" in a memory saved last week was a week ago, unless the person is writing it now. */
function writtenAt({ original, text }: Draft, now: Date): Date {
  return original && original.text === text.trim() ? new Date(original.createdAt) : now
}

const isToCome = ({ task }: Memory) =>
  task !== null && task.dueAt !== null && taskStatus(task, new Date()) === 'pending'

const shorten = (text: string) => (text.length > 160 ? `${text.slice(0, 160).trimEnd()}…` : text)

/** False once the person has left, so that a late answer does not take them somewhere else. */
function useOnScreen() {
  const onScreen = useRef(true)
  useEffect(() => {
    onScreen.current = true
    return () => {
      onScreen.current = false
    }
  }, [])
  return onScreen
}
