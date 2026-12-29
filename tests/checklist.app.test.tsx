import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { addDays, atTime, endOfDay } from '@/domain/dates'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { photoLibrary } from './fakePhotos'
import { speech } from './fakeSpeech'

const ANA = 'ana@example.com'
const user = userEvent.setup()
/** A Monday, at ten in the morning: the reminders of today have passed. */
const TODAY = new Date(2026, 11, 28, 10)
const TOMORROW = addDays(TODAY, 1)
let api: FakeApi

beforeEach(async () => {
  jest.useFakeTimers({ now: TODAY })
  api = new FakeApi()
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  speech.reset()
  photoLibrary.reset()
  locale.reset()
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})
afterEach(() => jest.useRealTimers())

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const press = async (name: string | RegExp) => user.press(await button(name))
const box = (name: string) => screen.findByRole('checkbox', { name })
const field = (label: string) => screen.findByLabelText(label)
const write = async (label: string, text: string) => user.type(await field(label), text)
const item = (id: string, text: string, completedAt: string | null = null) => ({ id, text, completedAt })
const sent = (method: string, path: string | RegExp) => api.callsTo(method, path).map(({ body }) => body)

async function open(words = en) {
  await renderRouter('./src/app')
  await press(words.welcome.start)
  await write(words.signIn.email, ANA)
  await press(words.signIn.send)
  await write(words.system.code.label, '482163')
  await button(new RegExp(words.home.write.replace('?', '\\?')))
}

async function openNew(text: string, words = en) {
  await open(words)
  await press(words.system.navigation.saveMemory)
  await write(words.form.text, text)
}
const saveNew = async () => {
  await press('Save memory')
  await screen.findByText('Memory saved. You can find it now.')
}

describe('the list of a memory', () => {
  const list = () => [item('a', 'milk'), item('b', 'eggs'), item('c', 'two kilos of sugar')]

  it('is shown and checked off, one after another, also with the flag off', async () => {
    const memory = api.add(ANA, { text: 'Go shopping', task: { dueAt: null, completedAt: null }, checklist: list() })
    await open()
    await press(/Go shopping/)
    expect(await screen.findByText('0 of 3 done')).toBeOnTheScreen()
    // The answers take their time: what was pressed is shown at once.
    let release = () => {}
    const waiting = new Promise<void>((resolve) => (release = resolve))
    api.before = ({ path }) => (path.includes('/checklist/') ? waiting : undefined)
    await user.press(await box('milk'))
    await user.press(await box('two kilos of sugar'))
    expect(await box('milk')).toBeChecked()
    expect(screen.getByText('2 of 3 done')).toBeOnTheScreen()
    // Only one on its way, so that the last answer is the latest.
    expect(api.callsTo('POST', /checklist/)).toHaveLength(1)
    await act(async () => release())
    await waitFor(() => expect(api.memories.get(memory.id)?.checklist.map(({ completedAt }) => completedAt !== null)).toEqual([true, false, true]))
    expect(await box('eggs')).not.toBeChecked()
    // It does not complete the to-do.
    expect(api.memories.get(memory.id)?.task?.completedAt).toBeNull()

    await user.press(await box('milk'))
    await waitFor(() => expect(api.memories.get(memory.id)?.checklist[0]?.completedAt).toBeNull())
    expect(api.callsTo('POST', /checklist/).map(({ path }) => path.split('/checklist/')[1])).toEqual(['a/complete', 'c/complete', 'a/reopen'])
    expect(screen.getByText('1 of 3 done')).toBeOnTheScreen()
  })

  it('goes back to how it was if it cannot be changed', async () => {
    api.add(ANA, { text: 'Go shopping', checklist: list() })
    await open()
    await press(/Go shopping/)
    await box('milk')
    api.online = false
    await user.press(await box('milk'))
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not change it/)
    expect(await box('milk')).not.toBeChecked()
  })

  it('is read again when an item was removed on another device', async () => {
    const memory = api.add(ANA, { text: 'Go shopping', checklist: list() })
    await open()
    await press(/Go shopping/)
    await box('milk')
    api.edit(memory.id, { checklist: [item('b', 'eggs')] })
    await user.press(await box('milk'))
    expect(await screen.findByText('0 of 1 done')).toBeOnTheScreen()
    expect(screen.queryByRole('checkbox', { name: 'milk' })).toBeNull()
  })

  it('is corrected, added to, removed from and checked off in the form, also with the flag off', async () => {
    const memory = api.add(ANA, { text: 'Go shopping', checklist: list() })
    await open()
    await press(/Go shopping/)
    await press('Edit memory')
    await write('Item 1', ' and cream')
    await user.press(await box('Done: eggs'))
    await press('Remove two kilos of sugar')
    // The return key writes the next one, right after.
    await fireEvent(await field('Item 1'), 'submitEditing')
    await write('Item 2', 'bread')
    await press('Add an item')
    await press('Save changes')
    await screen.findByText('Changes saved.')
    const [body] = sent('PATCH', /./)
    expect(body).toEqual({
      checklist: [
        { id: 'a', text: 'milk and cream', completed: false },
        { id: expect.stringMatching(/^[0-9a-f-]{36}$/), text: 'bread', completed: false },
        { id: 'b', text: 'eggs', completed: true },
      ],
      updatedAt: memory.updatedAt,
    })
    expect(await box('bread')).not.toBeChecked()
    expect(await box('eggs')).toBeChecked()
  })

  it('says next to the item what is wrong, and stops saying it once corrected', async () => {
    api.add(ANA, { text: 'Go shopping', checklist: list() })
    await open()
    await press(/Go shopping/)
    await press('Edit memory')
    await fireEvent.changeText(await field('Item 2'), 'e'.repeat(125))
    await press('Save changes')
    expect(await screen.findByText('It is too long. Remove 5 characters.')).toBeOnTheScreen()
    expect(sent('PATCH', /./)).toEqual([])
    await fireEvent.changeText(await field('Item 2'), 'eggs')
    expect(screen.queryByText(/It is too long/)).toBeNull()
  })

  it('keeps what was checked off on another device when both changed it', async () => {
    const memory = api.add(ANA, { text: 'Go shopping', checklist: list() })
    await open()
    await press(/Go shopping/)
    await press('Edit memory')
    await write('Item 1', ' and cream')
    api.edit(memory.id, { checklist: [item('a', 'milk'), item('b', 'eggs', '2026-12-28T10:00:00.000Z'), item('c', 'two kilos of sugar')] })
    await press('Save changes')
    await press('Save mine')
    await screen.findByText('Changes saved.')
    expect(api.memories.get(memory.id)?.checklist).toEqual([
      item('a', 'milk and cream'),
      item('b', 'eggs', '2026-12-28T10:00:00.000Z'),
      item('c', 'two kilos of sugar'),
    ])
  })

  it('is created from the form with the flag on, once even if the answer is lost', async () => {
    api.flags.suggestions = true
    await openNew('Go shopping')
    await press('Add a list')
    await write('Item 1', 'milk')
    await press('Add an item')
    await write('Item 2', 'two kilos of sugar')
    api.loseNextAnswer = true
    await press('Save memory')
    await screen.findByText('We could not save it')
    await saveNew()
    const bodies = sent('POST', '/memories')
    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toEqual(bodies[0])
    expect(bodies[0]).toMatchObject({ checklist: [{ text: 'milk', completed: false }, { text: 'two kilos of sugar', completed: false }] })
    expect(sent('PATCH', /./)).toEqual([])
    expect([...api.memories.values()].map(({ checklist }) => checklist.map(({ text }) => text))).toEqual([['milk', 'two kilos of sugar']])
  })

  it('speaks Spanish', async () => {
    locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 2 })
    api.add(ANA, { text: 'Hacer compras', checklist: list(), task: { dueAt: endOfDay(TOMORROW).toISOString(), hasTime: false, completedAt: null } })
    await open(es)
    await press(/Hacer compras/)
    expect(await screen.findByText('0 de 3 listos')).toBeOnTheScreen()
    await press('Editar recuerdo')
    expect(await box('Hecho: milk')).toBeOnTheScreen()
    expect(await button('Quitar milk')).toBeOnTheScreen()
    expect(await button('Agregar un ítem')).toBeOnTheScreen()
    expect(await screen.findByRole('switch', { name: 'A una hora concreta' })).not.toBeChecked()
    expect(await screen.findByText(/^Sin hora, recibirás el recordatorio ese día a las 0?9:00 en este teléfono/)).toBeOnTheScreen()
  })
})

describe('a date without a time', () => {
  const day = (date: Date) => ({ dueAt: endOfDay(date).toISOString(), hasTime: false, completedAt: null })
  const withTime = () => screen.findByRole('switch', { name: 'At a certain time' })

  it('is shown without one everywhere, and says when the phone warns, with the flag off', async () => {
    phone.permission = 'granted'
    const memory = api.add(ANA, { text: 'Go shopping', task: day(TOMORROW) })
    await open()
    await user.press(await screen.findByRole('tab', { name: 'Memories' }))
    await user.press(await screen.findByRole('radio', { name: 'Pending' }))
    expect(await screen.findByText('Tomorrow, Tue, Dec 29 · Pending')).toBeOnTheScreen()
    await press(/Go shopping/)
    expect(await screen.findByText('Tuesday, Dec 29, 2026')).toBeOnTheScreen()
    expect(await screen.findByText('Without a time, you will get the reminder that day at 9:00 AM on this phone.')).toBeOnTheScreen()
    expect(screen.queryByText(/11:59/)).toBeNull()
    await waitFor(() => expect([...phone.scheduled.values()]).toMatchObject([{ identifier: memory.id, at: atTime(TOMORROW, 9, 0).getTime() }]))
  })

  it('has no reminder once nine has passed, says so, and does not ask for permission', async () => {
    api.flags.suggestions = true
    await openNew('Go shopping today')
    await press(/^You wrote “today”/)
    await press('Use this date')
    expect(await withTime()).not.toBeChecked()
    expect(await screen.findByText('You will not get a reminder: without a time they come at 9:00 AM, and it has passed.')).toBeOnTheScreen()
    await saveNew()
    expect(sent('POST', '/memories')[0]).toMatchObject({ task: { dueAt: endOfDay(TODAY).toISOString(), hasTime: false } })
    expect(phone.asked).toBe(0)
    expect(phone.scheduled.size).toBe(0)
  })

  it('is what the words offer with the flag on, on the day that is confirmed', async () => {
    api.flags.suggestions = true
    await openNew('Tomorrow go shopping')
    await press(/^You wrote “Tomorrow”\. Add the date: Tomorrow, Tue, Dec 29/)
    await press('Use this date')
    expect(await screen.findByText(/^Without a time, you will get the reminder that day at 9:00 AM on this phone\. When you save/)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /AM|PM/ })).toBeNull()
    await saveNew()
    expect(sent('POST', '/memories')[0]).toMatchObject({ task: { dueAt: endOfDay(TOMORROW).toISOString(), hasTime: false } })
    await waitFor(() => expect([...phone.scheduled.values()].map(({ at }) => at)).toEqual([atTime(TOMORROW, 9, 0).getTime()]))
    expect(phone.asked).toBe(1)
  })

  it('keeps the time that was written, with the flag on', async () => {
    api.flags.suggestions = true
    await openNew('Tomorrow at 3:30 pm go shopping')
    await press(/^You wrote “Tomorrow at 3:30 pm”/)
    await press('Use this date')
    expect(await withTime()).toBeChecked()
    await saveNew()
    expect(sent('POST', '/memories')[0]?.task).toEqual({ dueAt: atTime(TOMORROW, 15, 30).toISOString() })
  })

  it('can be chosen by hand with the flag on, and get a time again', async () => {
    api.flags.suggestions = true
    await openNew('Go shopping')
    await user.press(await screen.findByRole('switch', { name: 'Mark as pending' }))
    await press('Add a date')
    await user.press(await screen.findByRole('radio', { name: 'Wednesday, December 30, 2026' }))
    await press('Use this date')
    // As always at first.
    expect(await button('9:00 AM')).toBeOnTheScreen()
    await user.press(await withTime())
    expect(screen.queryByRole('button', { name: '9:00 AM' })).toBeNull()
    // Another day is still without a time.
    await press('Wednesday, Dec 30, 2026')
    await user.press(await screen.findByRole('radio', { name: 'Thursday, December 31, 2026' }))
    await press('Use this date')
    expect(await withTime()).not.toBeChecked()
    await saveNew()
    const thursday = new Date(2026, 11, 31)
    expect(sent('POST', '/memories')[0]?.task).toEqual({ dueAt: endOfDay(thursday).toISOString(), hasTime: false })

    await press(/Go shopping/)
    await press('Edit memory')
    await user.press(await withTime())
    await press('Save changes')
    await screen.findByText('Changes saved.')
    expect(sent('PATCH', /./)[0]?.task).toEqual({ dueAt: atTime(thursday, 9, 0).toISOString() })
    expect([...api.memories.values()][0]?.task).toMatchObject({ hasTime: true })
  })
})

describe('with the flag off', () => {
  it('nothing is offered, and what is sent is the same as always', async () => {
    await openNew('Tomorrow go shopping')
    expect(screen.queryByRole('button', { name: 'Add a list' })).toBeNull()
    await press(/^You wrote “Tomorrow”/)
    await press('Use this date')
    expect(await button('9:00 AM')).toBeOnTheScreen()
    expect(screen.queryByRole('switch', { name: 'At a certain time' })).toBeNull()
    await saveNew()
    const [body] = sent('POST', '/memories')
    const dueAt = atTime(TOMORROW, 9, 0).toISOString()
    expect(JSON.stringify(body)).toBe(
      JSON.stringify({ id: body?.id, text: 'Tomorrow go shopping', person: null, place: null, item: null, task: { dueAt }, language: 'en' }),
    )
  })

  it('a memory without a list does not offer one when it is edited', async () => {
    api.add(ANA, { text: 'Go shopping' })
    await open()
    await press(/Go shopping/)
    await press('Edit memory')
    await field('Your memory · required')
    expect(screen.queryByRole('button', { name: 'Add a list' })).toBeNull()
  })
})

describe('with an API from before lists', () => {
  it('works as always, and nothing that it refuses is sent, even with the flag on', async () => {
    api.knowsLists = false
    api.flags.suggestions = true
    const memory = api.add(ANA, { text: 'Go shopping', task: { dueAt: atTime(TOMORROW, 15, 0).toISOString(), completedAt: null } })
    await open()
    await press(/Go shopping/)
    expect(await screen.findByText('Tuesday, Dec 29, 2026 · 3:00 PM')).toBeOnTheScreen()
    await press('Edit memory')
    await write('Your memory · required', ' on friday')
    expect(screen.queryByRole('button', { name: 'Add a list' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'At a certain time' })).toBeNull()
    await press('Save changes')
    await screen.findByText('Changes saved.')
    expect(sent('PATCH', /./)).toEqual([{ text: 'Go shopping on friday', language: 'en', updatedAt: memory.updatedAt }])
  })

  it('refuses a new list, and it can be removed to save the rest', async () => {
    api.knowsLists = false
    api.flags.suggestions = true
    await openNew('Go shopping')
    await press('Add a list')
    await write('Item 1', 'milk')
    await press('Save memory')
    expect(await screen.findByText('We could not save it')).toBeOnTheScreen()
    await press('Remove milk')
    await saveNew()
    expect(sent('POST', '/memories').at(-1)).not.toHaveProperty('checklist')
  })
})
