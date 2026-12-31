import AsyncStorage from '@react-native-async-storage/async-storage'
import { MemoriesApi } from '@/api/memories'
import { memory as parse } from '@/api/parse'
import { type ChecklistEntry, mergeChecklists } from '@/domain/checklist'
import { atTime, endOfDay } from '@/domain/dates'
import { abilitiesOf, checkDraft, contentOfDraft, type Draft, draftOf, emptyDraft, isEmptyDraft, moveDue, restoredDraft } from '@/domain/draft'
import { changesBetween, contentOf, type MemoryContent } from '@/domain/memory'
import { onTopOf } from '@/features/memories/saveDraft'
import { isChanged } from '@/features/memories/useDraft'
import { en } from '@/language/words/en'
import { Drafts } from '@/storage/drafts'
import { deviceStorage } from '@/storage/storage'
import request from './fixtures/checklists/peticion-confirmar-lista.json'
import confirmed from './fixtures/checklists/respuesta-lista-confirmada.json'

const entry = (id: string, text = id, completed = false): ChecklistEntry => ({ id, text, completed })
const saved = parse(confirmed)
/** As an API from before lists sends it. */
const { checklist: _, ...without } = confirmed
const old = parse({ ...without, task: { dueAt: '2026-12-30T03:59:59.999Z', completedAt: null } })
const now = new Date('2026-12-28T14:00:00.000Z')

describe('reading a memory', () => {
  it('has its list and its date without a time', () => {
    expect(saved.checklist).toEqual(confirmed.checklist)
    expect(saved.task).toEqual({ dueAt: confirmed.task.dueAt, hasTime: false, completedAt: null })
  })

  it('knows when the API is from before them: its dates have a time', () => {
    expect(old).toMatchObject({ checklist: null, task: { hasTime: true } })
    expect(parse({ ...confirmed, task: { dueAt: null, hasTime: false, completedAt: null } }).task?.hasTime).toBe(false)
  })
})

describe('what is sent', () => {
  function api() {
    const sent: { path: string; body?: unknown }[] = []
    const memories = new MemoriesApi(
      async (call) => {
        sent.push(call)
        return call.parse(confirmed)
      },
      () => 'es',
    )
    return { memories, sent }
  }
  const content = contentOf(saved)

  it('confirms a list as in the contract', async () => {
    const { memories, sent } = api()
    await memories.edit(saved.id, { checklist: request.checklist, task: { dueAt: request.task.dueAt, hasTime: false } }, request.updatedAt)
    expect(sent[0]?.body).toEqual(request)
  })

  it('has a list and a date without a time only when there are', async () => {
    const { memories, sent } = api()
    await memories.create(saved.id, content)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.body).toMatchObject({ checklist: request.checklist, task: { dueAt: request.task.dueAt, hasTime: false } })

    // Exactly the same as before, also in its order.
    const dueAt = '2026-12-29T13:00:00.000Z'
    const plain: MemoryContent = { ...content, task: { dueAt, hasTime: true }, checklist: [] }
    await memories.create(saved.id, plain).catch(() => {})
    expect(JSON.stringify(sent[1]?.body)).toBe(
      JSON.stringify({ id: saved.id, text: saved.text, person: null, place: null, item: null, task: { dueAt }, language: 'es' }),
    )
    for (const [task, expected] of [[{ dueAt, hasTime: true }, { dueAt }], [{ dueAt: null, hasTime: false }, { dueAt: null }], [null, null]] as const) {
      await memories.edit('1', { task }, 'seen')
      expect(sent.at(-1)?.body).toEqual({ task: expected, updatedAt: 'seen' })
    }
    await memories.edit('1', { checklist: [] }, 'seen')
    expect(sent.at(-1)?.body).toEqual({ checklist: [], updatedAt: 'seen' })
  })

  it('checks off one item by its address, without a body', async () => {
    const { memories, sent } = api()
    await memories.setItemCompleted('m', 'i', true)
    await memories.setItemCompleted('m', 'i', false)
    expect(sent.map(({ path, body }) => [path, body])).toEqual([
      ['/memories/m/checklist/i/complete', undefined],
      ['/memories/m/checklist/i/reopen', undefined],
    ])
  })
})

describe('what changed', () => {
  const content = contentOf(saved)
  it('counts the time of a date, not only its instant', () => {
    const task = content.task!
    expect(changesBetween(content, { ...content, task: { ...task, hasTime: true } })).toEqual({ task: { ...task, hasTime: true } })
    const undated = { ...content, task: { dueAt: null, hasTime: false } }
    expect(changesBetween(undated, { ...content, task: { dueAt: null, hasTime: true } })).toEqual({})
  })

  it('counts the words, the order and what is done in a list', () => {
    const [first, second, third] = content.checklist as [ChecklistEntry, ChecklistEntry, ChecklistEntry]
    for (const checklist of [[first, second], [second, first, third], [first, second, { ...third, text: 'x' }], [first, second, { ...third, completed: true }]]) {
      expect(changesBetween(content, { ...content, checklist })).toEqual({ checklist })
    }
    expect(changesBetween(content, { ...content, checklist: [...content.checklist] })).toEqual({})
  })
})

describe('a list that changed in two places', () => {
  it('keeps what each one did', () => {
    const before = [entry('milk'), entry('eggs'), entry('sugar'), entry('bread')]
    const mine = [entry('milk', 'oat milk'), entry('eggs', 'eggs', true), entry('bread'), entry('tea')]
    const latest = [entry('milk', 'milk', true), entry('eggs', 'six eggs'), entry('sugar'), entry('jam')]
    expect(mergeChecklists(before, mine, latest)).toEqual([
      entry('milk', 'oat milk', true),
      entry('eggs', 'six eggs', true),
      entry('jam'),
      entry('tea'),
    ])
  })

  it('brings back what was removed elsewhere only if it was changed here', () => {
    const before = [entry('milk'), entry('eggs')]
    expect(mergeChecklists(before, [entry('milk', 'oat milk'), entry('eggs')], [])).toEqual([entry('milk', 'oat milk')])
  })

  it('takes the latest one if the person did not touch theirs', () => {
    const latest = { ...saved, checklist: [], updatedAt: 'later' }
    const merged = onTopOf(latest, { ...draftOf(saved), text: 'Other' })
    expect(merged).toMatchObject({ text: 'Other', checklist: [], hasTime: false, original: latest })
  })
})

describe('a draft', () => {
  it('leaves out the items without words, and is empty with only those', () => {
    const draft: Draft = { ...emptyDraft('1'), checklist: [entry('a', '  '), entry('b', ' milk ')] }
    expect(contentOfDraft(draft).checklist).toEqual([entry('b', 'milk')])
    expect(isEmptyDraft(draft)).toBe(false)
    expect(isEmptyDraft({ ...draft, checklist: [entry('a', '  ')] })).toBe(true)
  })

  it('says which item is too long, and when there are too many', () => {
    const check = (checklist: ChecklistEntry[]) => checkDraft({ ...emptyDraft('1'), text: 'x', checklist }, now, en.form.check)
    expect(check([entry('a', 'a'.repeat(120)), entry('b', 'b'.repeat(123))])).toEqual({ 'checklist.b': 'It is too long. Remove 3 characters.' })
    const fifty = Array.from({ length: 50 }, (_each, index) => entry(String(index)))
    expect(check([...fifty, entry('blank', ' ')])).toEqual({})
    expect(check([...fifty, entry('more')])).toEqual({ checklist: 'A list can have up to 50 items.' })
  })

  it('moves its date with or without a time', () => {
    const day = new Date(2026, 11, 30)
    const undated = { dueAt: null, hasTime: true }
    expect(moveDue(undated, day, now)).toEqual({ dueAt: atTime(day, 9, 0).toISOString(), hasTime: true })
    expect(moveDue({ dueAt: endOfDay(now).toISOString(), hasTime: false }, day, now)).toEqual({ dueAt: endOfDay(day).toISOString(), hasTime: false })
  })

  it('offers lists only while they are on, and never with an API that does not know them', () => {
    const none = { ...saved, checklist: [], task: null }
    const all = { checklist: true, dayOnly: true, repeat: false }
    const nothing = { checklist: false, dayOnly: false, repeat: false }
    expect(abilitiesOf(emptyDraft('1'), false)).toEqual(nothing)
    expect(abilitiesOf(emptyDraft('1'), true)).toEqual(all)
    expect(abilitiesOf(draftOf(none), false)).toEqual(nothing)
    expect(abilitiesOf(draftOf(none), true)).toEqual(all)
    expect(abilitiesOf(draftOf(saved), false)).toEqual(all)
    // Also after removing everything, to be able to go back.
    expect(abilitiesOf({ ...draftOf(saved), checklist: [], dueAt: null, hasTime: true }, false)).toEqual(all)
    expect(abilitiesOf(draftOf(old), true)).toEqual(nothing)
  })
})

describe('a draft kept by an older app', () => {
  const { hasTime: _h, checklist: _c, ...oldNew } = { ...emptyDraft('1'), text: 'Milk', pending: true, dueAt: '2027-01-05T13:00:00.000Z' }
  // It copied the memory without what it did not know.
  const { checklist: _l, task: __, ...rest } = saved
  const { hasTime: _t, checklist: _i, ...oldEdit } = draftOf(saved)
  const oldOriginal = { ...rest, task: { dueAt: saved.task!.dueAt, completedAt: null } }

  beforeEach(() => AsyncStorage.clear())

  it('opens well, and its date has a time', async () => {
    const edit = { ...oldEdit, text: 'Other', original: oldOriginal }
    await deviceStorage.set('recuerda.drafts.v1', JSON.stringify({ owner: 'ana', drafts: { new: oldNew, [saved.id]: edit } }))
    const drafts = new Drafts(deviceStorage)
    await drafts.open('ana')
    expect(contentOfDraft(drafts.get('new')!)).toMatchObject({ text: 'Milk', task: { dueAt: '2027-01-05T13:00:00.000Z', hasTime: true }, checklist: [] })
    const restored = drafts.get(saved.id)!
    // Only what was written is sent: the list and the date of the memory stay as they are.
    expect(changesBetween(contentOf(restored.original!), contentOfDraft(restored))).toEqual({ text: 'Other' })
    expect(abilitiesOf(restored, true)).toEqual({ checklist: false, dayOnly: false, repeat: false })
    // Nor is anything lost if it changed meanwhile.
    expect(contentOfDraft(onTopOf(saved, restored))).toEqual({ ...contentOf(saved), text: 'Other' })
  })

  it('changes nothing in one of this version', () => {
    for (const draft of [emptyDraft('1'), draftOf(saved), draftOf(old), { ...draftOf(saved), checklist: [entry('a')] }]) {
      const kept = JSON.parse(JSON.stringify(draft))
      expect(restoredDraft(kept)).toEqual(draft)
      expect(isChanged(restoredDraft(kept))).toBe(isChanged(draft))
    }
  })
})
