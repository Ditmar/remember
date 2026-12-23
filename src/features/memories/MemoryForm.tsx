import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Keyboard, Platform, type TextInputInstance, type ViewInstance } from 'react-native'
import { AppHeader, Button, Notice, SettingRow, Text, TextArea } from '@/design-system'
import { formatSaved } from '@/domain/dates'
import { checkDraft, type Draft, type DraftErrors, draftOf } from '@/domain/draft'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { type Memory, taskStatus } from '@/domain/memory'
import { AppScreen } from '@/ui/AppScreen'
import { useServices } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useVoice } from '../voice/useVoice'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'
import { DetailFields } from './DetailFields'
import { DueFields } from './DueFields'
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
  onBack: () => void
  onSaved: (memory: Memory) => void
}

type Problem = { kind: 'failed'; message: string } | { kind: 'conflict'; latest: Memory } | { kind: 'deleted' }

export function MemoryForm({ title, saveLabel, form, children, autoFocus = false, onBack, onSaved }: MemoryFormProps) {
  const { memories, reminders } = useServices()
  const client = useQueryClient()
  const now = useNow()
  const { draft, update, replace } = form
  const [errors, setErrors] = useState<DraftErrors>({})
  /** What was wrong the last time it was sent. Unlike `errors`, it does not change while the person writes. */
  const [rejected, setRejected] = useState<DraftErrors>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)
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
    const found = checkDraft(current, new Date())
    if (Object.keys(found).length > 0) return reject(found)
    reject({})
    setSaving(true)
    try {
      const result = await saveDraft(memories, current)
      if ('conflict' in result) return setProblem({ kind: 'conflict', latest: result.conflict })
      form.forget()
      await rememberChange(client, result.saved)
      if (onScreen.current) onSaved(result.saved)
      // The best moment to ask: it is clear what it is for.
      if (isToCome(result.saved)) void reminders.ask()
    } catch (error) {
      // If the session ended, the draft waits until the person signs in again.
      if (!(error instanceof ApiError) || hasCode(error, 'unauthenticated')) return
      if (hasCode(error, 'not_found')) return setProblem({ kind: 'deleted' })
      const fields = errorsOf(error)
      if (fields) reject(fields)
      else setProblem({ kind: 'failed', message: explain(error) })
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
            <Notice tone="error" title="We could not save it" message={`Your text is still here. ${problem.message}`} />
          )}
          {problem?.kind === 'conflict' && (
            <>
              <Notice
                tone="warning"
                title="It changed on another device"
                message={`Your text is still here. The latest version, from ${formatSaved(new Date(problem.latest.updatedAt), now)}, says: “${shorten(problem.latest.text)}”`}
              />
              <Button ref={action} label="Save mine" onPress={() => saveMine(problem.latest)} />
              <Button variant="secondary" label="Use the latest version" onPress={() => takeLatest(problem.latest)} />
            </>
          )}
          {problem?.kind === 'deleted' && (
            <>
              <Notice
                tone="warning"
                title="It was deleted on another device"
                message="Your text is still here. You can save it as a new memory."
              />
              <Button ref={action} label="Save as a new memory" onPress={saveAsNew} />
            </>
          )}
          {(!problem || problem.kind === 'failed') && (
            <Button
              ref={action}
              label={saving ? 'Saving…' : saveLabel}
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
        label="Your memory · required"
        placeholder="What do you want to remember?"
        helper="For example: “I lent my ladder to Carlos” or “I put the keys in the drawer”."
        value={draft.text}
        onChangeText={(value) => {
          // Writing takes over from speaking.
          voice.cancel()
          change({ text: value })
        }}
        {...(errors.text !== undefined && { error: errors.text })}
        disabled={saving}
        autoFocus={autoFocus}
        action={voice.available && <VoiceButton voice={voice} label="Say it instead of writing" disabled={saving} />}
      />
      <VoiceMessage voice={voice} />
      <DetailFields
        draft={draft}
        errors={errors}
        onChange={change}
        disabled={saving}
        refs={{ person, place, item }}
      />
      <SettingRow
        title="Mark as pending"
        helper="Turn it on for something you have to do. You can add a date."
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
function errorsOf({ fields }: ApiError): DraftErrors | null {
  const { text, person, place, item, 'task.dueAt': dueAt } = fields
  const known = Object.entries({ text, person, place, item, dueAt }).filter(([, message]) => message !== undefined)
  return known.length > 0 ? Object.fromEntries(known) : null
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
