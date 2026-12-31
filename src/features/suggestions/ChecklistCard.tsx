import { useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { useRef, useState } from 'react'
import { Keyboard, type TextInputInstance } from 'react-native'
import { Button, Notice, SuggestionCard, Text } from '@/design-system'
import { endOfDay } from '@/domain/dates'
import { checkDraft, contentOfDraft, type Draft, type DraftErrors, draftOf, dueOf } from '@/domain/draft'
import { explain, hasCode } from '@/domain/errors'
import { contentOf, type Due, isToCome, type Memory } from '@/domain/memory'
import { findMentionedDate } from '@/domain/mentionedDate'
import type { ChecklistSuggestion } from '@/domain/suggestions'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useNow } from '@/ui/useNow'
import { useOnScreen } from '@/ui/useOnScreen'
import { ChecklistFields } from '../memories/ChecklistFields'
import { DueFields } from '../memories/DueFields'
import { shorten } from '../memories/MemoryForm'
import { forgetMemory, rememberChange } from '../memories/queries'
import { type ListContent, saveChecklist } from './saveChecklist'

interface ChecklistCardProps {
  suggestion: ChecklistSuggestion
  /** As it was saved, with its photos. */
  memory: Memory
  /** It was saved or dismissed. */
  onDone: () => void
}

type Problem = { kind: 'failed'; message: string } | { kind: 'empty' } | { kind: 'conflict'; latest: Memory }

/** Adds a list, with its date, to the memory that was just saved. Until the person says so, nothing changes. */
export function ChecklistCard({ suggestion, memory, onDone }: ChecklistCardProps) {
  const { memories, reminders, drafts, language } = useServices()
  const { suggestions, form, errors: errorWords, dates } = useTexts()
  const t = suggestions.list
  const client = useQueryClient()
  const { show } = useSnackbar()
  const now = useNow()
  const onScreen = useOnScreen()
  /** The latest version that is known. What the card shows goes on top of it. */
  const [base, setBase] = useState(memory)
  const [list, setList] = useState<Pick<Draft, 'checklist' | 'dueAt' | 'hasTime' | 'repeat'>>(() => ({
    checklist: suggestion.items.map(({ id, text }) => ({ id, text, completed: false })),
    ...firstDue(memory, language.code()),
  }))
  const [isDateChosen, setDateChosen] = useState(false)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)
  /** It was deleted elsewhere: it can only be saved as another one, always with the same id. */
  const [newId, setNewId] = useState<string | null>(null)
  /** Known at once, unlike the state: a second press can come before the button is drawn again. */
  const busy = useRef(false)
  const sent = useRef<ListContent | null>(null)
  const fields = useRef(new Map<string, TextInputInstance>())

  function change(changes: Partial<typeof list>) {
    setList({ ...list, ...changes })
    setErrors({})
    setProblem(null)
  }

  async function save() {
    if (busy.current) return
    const draft: Draft = { ...draftOf(base), pending: true, ...list }
    const { checklist, task } = contentOfDraft(draft)
    setProblem(checklist.length === 0 ? { kind: 'empty' } : null)
    const found = checkDraft(draft, new Date(), form.check)
    setErrors(found)
    const wrong = [...fields.current].find(([id]) => found[`checklist.${id}`])?.[1]
    wrong?.focus()
    if (checklist.length === 0 || Object.keys(found).length > 0) return
    busy.current = true
    Keyboard.dismiss()
    setSaving(true)
    const content: ListContent = { checklist, task: task ?? { dueAt: null, hasTime: false } }
    try {
      const saved = newId ? await saveAsNew(newId, content) : await saveHere(content)
      if (!saved) return onScreen.current ? undefined : keep(draft)
      await rememberChange(client, saved)
      // The best moment to ask: it is clear what it is for.
      if (isToCome(saved, new Date())) void reminders.ask()
      if (!onScreen.current) return
      show({ tone: 'success', message: t.saved }, { onNextScreen: true })
      onDone()
    } catch (error) {
      if (hasCode(error, 'not_found') && !newId) {
        void forgetMemory(client, base.id)
        const id = Crypto.randomUUID()
        return onScreen.current ? setNewId(id) : keep(draft, id)
      }
      if (hasCode(error, 'unauthenticated') || !onScreen.current) return keep(draft)
      setProblem({ kind: 'failed', message: explain(error, errorWords) })
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  async function saveHere(content: ListContent): Promise<Memory | null> {
    const earlier = sent.current
    sent.current = content
    const result = await saveChecklist(memories, { base, content, sent: earlier, isDateChosen })
    if ('saved' in result) return result.saved
    sent.current = null
    setBase(result.conflict)
    setList({ checklist: result.list.checklist, ...dueOf(result.list.task) })
    setProblem({ kind: 'conflict', latest: result.conflict })
    return null
  }

  async function saveAsNew(id: string, content: ListContent): Promise<Memory> {
    const { saved } = await memories.create(id, { ...contentOf(base), ...content }, new Date(base.createdAt))
    return saved
  }

  /** The card is gone and the person had said yes to this list, so it waits where the other drafts do. */
  function keep(draft: Draft, id = newId) {
    if (!id) drafts.set(base.id, draft)
    else if (drafts.get('new')) return
    else drafts.set('new', { ...draft, id, photos: [], writtenAt: base.createdAt, original: null })
    show({ tone: 'warning', message: id ? form.draftKept : t.kept }, { onNextScreen: true })
  }

  const isGone = newId !== null
  return (
    <SuggestionCard icon="note" title={t.title} message={t.message}>
      <ChecklistFields
        entries={list.checklist}
        onChange={(checklist) => change({ checklist })}
        errors={errors}
        disabled={saving}
        fields={fields}
      />
      <DueFields
        due={list}
        onChange={(due) => {
          setDateChosen(true)
          change(due)
        }}
        dayOnly
        now={now}
        error={errors.dueAt}
        disabled={saving}
      />
      {!list.dueAt && (
        <Text variant="auxiliary" color="muted">
          {t.noDate}
        </Text>
      )}
      {problem?.kind === 'empty' && <Notice tone="error" {...t.noItems} />}
      {isGone && (
        <Notice tone="warning" title={t.gone.title} message={base.photos.length > 0 ? t.gone.messageWithPhotos : t.gone.message} />
      )}
      {problem?.kind === 'conflict' && (
        <Notice
          tone="warning"
          title={t.conflict.title}
          message={t.conflict.message(dates.formatSaved(new Date(problem.latest.updatedAt), now), shorten(problem.latest.text))}
        />
      )}
      {problem?.kind === 'failed' && (
        <Notice tone="error" title={t.notSaved} message={`${isGone ? '' : `${t.stillHere} `}${problem.message}`} />
      )}
      <Button label={saving ? form.saving : isGone ? t.gone.action : t.save} onPress={() => void save()} loading={saving} />
      <Button variant="text" label={t.dismiss} onPress={onDone} disabled={saving} />
    </SuggestionCard>
  )
}

/** The date the person chose or, if there is none, the one in their words. */
function firstDue(memory: Memory, language: string): Due {
  if (memory.task?.dueAt) return dueOf(memory.task)
  const found = findMentionedDate(memory.text, language, new Date(memory.createdAt), new Date())
  if (!found) return dueOf(null)
  // Without a time, any moment of that day is fine: the one that comes with it is made up.
  const date = found.hasTime ? found.date : endOfDay(found.date)
  return { dueAt: date.toISOString(), hasTime: found.hasTime }
}
