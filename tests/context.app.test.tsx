import { screen, waitFor } from '@testing-library/react-native'
import { type Context, untouched, withContext, withoutAdded } from '@/domain/context'
import { type Draft, emptyDraft } from '@/domain/draft'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import type { FakeApi } from './fakeApi'
import { newPhone, open, press, TODAY, user, write } from './signedIn'

const nothing: Context = { person: null, place: null, item: null, task: null, mentionedDate: null }
const NOTE = 'Take the washer to the workshop with Carlos'
const TOMORROW = new Date(2026, 11, 29, 15).toISOString()
const found: Context = { ...nothing, person: 'Carlos', place: 'workshop', item: 'washer', task: { dueAt: TOMORROW, hasTime: true } }
const { form: t } = en
let api: FakeApi

const start = async (flags: Record<string, boolean> = { assistedSave: true }) => {
  api = await newPhone(flags)
  api.context = () => found
  await open()
  await press('Save a memory')
}
const asked = () => api.callsTo('POST', '/memories/context').map(({ body }) => body)
const sent = () => api.callsTo('POST', '/memories').map(({ body }) => body)
const save = () => press(t.save)
const isSaved = () => waitFor(() => expect(api.memories.size).toBe(1))

afterEach(() => jest.useRealTimers())

describe('saving with the AI', () => {
  it('fills in what was left empty, says it, and lets it be reviewed', async () => {
    await start()
    expect(await screen.findByText(t.assisted.notice)).toBeOnTheScreen()
    await write(t.text, NOTE)
    await save()
    expect(await screen.findByText(/^Memory saved with: .*Carlos · workshop · washer$/)).toBeOnTheScreen()
    expect(asked()).toMatchObject([{ text: NOTE, timeZone: expect.any(String), writtenAt: expect.any(String) }])
    expect(sent()).toMatchObject([{ text: NOTE, person: 'Carlos', place: 'workshop', item: 'washer', task: { dueAt: TOMORROW } }])
    // What it added is not taken for something to correct.
    expect(api.callsTo('PATCH', /memories/)).toEqual([])
    await press(t.assisted.review)
    expect((await screen.findAllByLabelText(t.detail.person.label)).at(-1)).toHaveDisplayValue('Carlos')
  })

  it('never changes what the person wrote', async () => {
    await start()
    await write(t.text, NOTE)
    await press('Add person')
    await write(t.detail.person.label, 'Charly')
    await save()
    await isSaved()
    expect(sent()).toMatchObject([{ person: 'Charly', place: 'workshop' }])
  })

  it('is as always while the flag is off', async () => {
    await start({})
    expect(screen.queryByText(t.assisted.notice)).toBeNull()
    await write(t.text, NOTE)
    await save()
    expect(await screen.findByText(t.saved)).toBeOnTheScreen()
    expect(asked()).toEqual([])
    expect(sent()).toMatchObject([{ text: NOTE, person: null, place: null, item: null, task: null }])
  })

  it.each([
    ['fails', () => ({ status: 500 })],
    ['was just turned off', () => ({ status: 403, body: { error: { code: 'feature_off', message: 'Off' } } })],
    ['could not read it', () => ({ status: 200, body: { context: null } })],
    ['answers something else', () => ({ status: 200, body: { context: { person: 3 } } })],
  ])('saves the words as they are if the API %s', async (_, answer) => {
    await start()
    api.before = ({ path }) => (path === '/memories/context' ? answer() : undefined)
    await write(t.text, NOTE)
    await save()
    expect(await screen.findByText(t.saved)).toBeOnTheScreen()
    expect(sent()).toMatchObject([{ text: NOTE, person: null, task: null }])
  })

  it('does not bring back what was removed after a failure, nor asks again for the same words', async () => {
    await start()
    let fails = true
    api.before = ({ method, path }) => (fails && method === 'POST' && path === '/memories' ? { status: 500 } : undefined)
    await write(t.text, NOTE)
    await save()
    expect(await screen.findByText(t.notSaved)).toBeOnTheScreen()
    const person = screen.getByLabelText(t.detail.person.label)
    expect(person).toHaveDisplayValue('Carlos')
    await user.clear(person)
    fails = false
    await save()
    expect(await screen.findByText(/^Memory saved with: .*· workshop · washer$/)).toBeOnTheScreen()
    expect(screen.queryByText(/Carlos ·/)).toBeNull()
    expect(asked()).toHaveLength(1)
    expect(sent().at(-1)).toMatchObject({ person: null, place: 'workshop' })
  })

  it('sends the day that only the API understood, without making it something to do', async () => {
    await start({ assistedSave: true, mentionedDates: true })
    const mentionedDate = { at: new Date(2026, 11, 24, 23, 59, 59, 999).toISOString(), hasTime: false }
    api.context = () => ({ ...nothing, mentionedDate })
    await write(t.text, 'We had dinner on Christmas Eve')
    await save()
    await isSaved()
    expect(sent()).toMatchObject([{ task: null, mentionedDate }])
  })
})

describe('the context of a draft', () => {
  const draft = (changes: Partial<Draft> = {}): Draft => ({ ...emptyDraft('1'), text: NOTE, ...changes })

  it('keeps the date that was chosen, and leaves out one that has passed', () => {
    const chosen = new Date(2027, 0, 5, 9).toISOString()
    expect(withContext(draft({ pending: true, dueAt: chosen }), found, TODAY).draft).toMatchObject({ pending: true, dueAt: chosen })
    const late = { ...found, task: { dueAt: new Date(2026, 11, 27).toISOString(), hasTime: true } }
    expect(withContext(draft(), late, TODAY).draft).toMatchObject({ pending: true, dueAt: null })
  })

  it('goes away with the words that it came from, but not what the person changed', () => {
    const { draft: filled, added } = withContext(draft(), found, TODAY)
    expect(withoutAdded(filled, added)).toMatchObject({ person: '', place: '', item: '', pending: false, dueAt: null, hasTime: true })
    const moved = { ...filled, person: 'Luis', dueAt: new Date(2027, 0, 5, 9).toISOString() }
    expect(withoutAdded(moved, added)).toMatchObject({ person: 'Luis', place: '', pending: true, dueAt: moved.dueAt })
    expect(untouched(moved, added)).not.toHaveProperty('person')
  })

  it('says it in both languages', () => {
    expect(es.form.assisted.saved('Ana')).toBe('Recuerdo guardado con: Ana')
  })
})
