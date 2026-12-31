import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Keyboard, Platform, type TextInputInstance, type ViewInstance } from 'react-native'
import { AppHeader, Button, DatePicker, Notice, SettingRow, Text, TextArea } from '@/design-system'
import { abilitiesOf, ASK, checkDraft, type Draft, type DraftErrors, draftOf, isMoved, moveDue } from '@/domain/draft'
import { ApiError, explain, hasCode } from '@/domain/errors'
import { isToCome, MAX_PHOTOS, type Memory } from '@/domain/memory'
import type { Texts } from '@/language/texts'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useOnScreen } from '@/ui/useOnScreen'
import { useVoice } from '../voice/useVoice'
import { VoiceButton } from '../voice/VoiceButton'
import { VoiceMessage } from '../voice/VoiceMessage'
import { ChecklistFields } from './ChecklistFields'
import { refreshSpaces } from '../spaces/queries'
import { WhereFields } from '../spaces/WhereFields'
import { DetailFields } from './DetailFields'
import { DocumentFields } from './DocumentFields'
import { DateSuggestion } from './DateSuggestion'
import { DueFields } from './DueFields'
import { PhotoFields } from './PhotoFields'
import { rememberChange } from './queries'
import { onTopOf, type SavedDraft, saveDraft } from './saveDraft'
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
  onSaved: (result: SavedDraft) => void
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
  const can = abilitiesOf(draft, useFlag('suggestions'))
  // The things of the house are known by it.
  const flags = { households: useFlag('households'), documents: useFlag('documents') }
  const withItem = flags.households || flags.documents
  const onScreen = useOnScreen()
  const text = useRef<TextInputInstance>(null)
  const person = useRef<TextInputInstance>(null)
  const place = useRef<TextInputInstance>(null)
  const item = useRef<TextInputInstance>(null)
  const items = useRef(new Map<string, TextInputInstance>())
  const action = useRef<ViewInstance>(null)

  // While it saves nothing can be used, so the focus has to be placed again.
  useEffect(() => {
    if (saving) return
    const field = rejected.text ? text : rejected.person ? person : rejected.place ? place : rejected.item ? item : null
    const wrongItem = [...items.current].find(([id]) => rejected[`checklist.${id}`])?.[1]
    if (field) field.current?.focus()
    else if (wrongItem) wrongItem.focus()
    else if (problem && Platform.OS === 'web') action.current?.focus()
  }, [saving, rejected, problem])

  function change(changes: Partial<Draft>) {
    update(changes)
    // What is being corrected stops being wrong.
    const corrected = Object.keys(changes)
    const isWrong = ([name]: [string, unknown]) => !corrected.includes(name.split('.')[0] ?? name)
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(isWrong)))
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
      if (onScreen.current) onSaved(result)
      // The best moment to ask: it is clear what it is for.
      if (isToCome(result.saved, new Date())) void reminders.ask()
    } catch (error) {
      // If the session ended, the draft waits until the person signs in again.
      if (!(error instanceof ApiError) || hasCode(error, 'unauthenticated')) return
      if (hasCode(error, 'not_found')) {
        if (current.original && !isMoved(current)) return setProblem({ kind: 'deleted' })
        // They took the person out of that household, or the memory is gone: asking for the memory tells which one.
        const isThere = !current.original || (await memories.get(current.id).then(() => true, () => false))
        if (!isThere) return setProblem({ kind: 'deleted' })
        change({ space: ASK })
        reject({ space: t.where.gone })
        return void refreshSpaces(client)
      }
      const photoProblem = fileMessage(error, t)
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
    const copy = { ...draft, id: Crypto.randomUUID(), writtenAt: draft.writtenAt ?? draft.original?.createdAt ?? null, original: null }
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
      <WhereFields draft={draft} errors={errors} onChange={change} now={now} disabled={saving} />
      <DateSuggestion
        text={draft.text}
        dueAt={draft.dueAt}
        language={language.code()}
        writtenAt={writtenAt(draft, now)}
        now={now}
        dayOnly={can.dayOnly}
        onChoose={(due) => change({ pending: true, ...due })}
        disabled={saving}
      />
      <PhotoFields
        photos={draft.photos}
        onChange={(photos) => change({ photos })}
        adding={addingPhoto}
        onAdded={() => setAddingPhoto(false)}
        disabled={saving}
      />
      <DocumentFields documents={draft.documents} onChange={(documents) => change({ documents })} disabled={saving} />
      <DetailFields
        withItem={withItem}
        draft={draft}
        errors={errors}
        onChange={change}
        onAddPhoto={canAddPhoto ? () => setAddingPhoto(true) : undefined}
        disabled={saving}
        refs={{ person, place, item }}
      />
      {can.checklist && (
        <ChecklistFields
          entries={draft.checklist}
          onChange={(checklist) => change({ checklist })}
          errors={errors}
          disabled={saving}
          fields={items}
        />
      )}
      <SettingRow
        title={t.pending}
        helper={t.pendingHelper}
        value={draft.pending}
        onValueChange={(pending) => {
          // Makes room for the date, which appears below.
          Keyboard.dismiss()
          change(pending ? { pending } : { pending, dueAt: null, hasTime: true })
        }}
        disabled={saving}
      />
      {draft.pending && (
        <DueFields
          due={draft}
          onChange={change}
          dayOnly={can.dayOnly}
          withReminder={draft.space === null}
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
          change({ pending: true, ...moveDue(draft, day, now) })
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
  // The API counts the items that were sent, and the draft may have some without words.
  const checklist = Object.entries(fields).find(([name]) => /^checklist(\.|$)/.test(name))?.[1]
  const known = Object.entries({ text, person, place, item, dueAt, checklist }).flatMap(([name, message]) =>
    message === undefined ? [] : [[name, say(message)]],
  )
  return known.length > 0 ? Object.fromEntries(known) : null
}

/** The API explains these in English, and only the app knows what to do. */
function fileMessage(error: ApiError, { photos, documents }: Texts['form']): string | null {
  const { message } = error
  if (hasCode(error, 'too_many_photos')) return photos.tooMany
  if (hasCode(error, 'too_many_documents')) return documents.tooMany
  if (hasCode(error, 'feature_off')) return /document/i.test(message) ? documents.off : photos.off
  if (hasCode(error, 'invalid_document')) return documents.failed.message
  if (hasCode(error, 'too_large', 'invalid_photo')) return photos.failed.message
  return null
}

/** "Tomorrow" in a memory saved last week was a week ago, unless the person is writing it now. */
function writtenAt({ original, text }: Draft, now: Date): Date {
  return original && original.text === text.trim() ? new Date(original.createdAt) : now
}

/** Enough of a text to recognise it. */
export const shorten = (text: string) => (text.length > 160 ? `${text.slice(0, 160).trimEnd()}…` : text)
