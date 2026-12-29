import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { contacts } from '@/contacts/editor'
import { addDays, atTime, endOfDay } from '@/domain/dates'
import type { Memory } from '@/domain/memory'
import { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { photoLibrary } from './fakePhotos'

const user = userEvent.setup()
const NOTE = 'Tomorrow I have to buy milk, eggs and two kilos of sugar'
const TODAY = new Date(2026, 11, 28, 10)
const TOMORROW = addDays(TODAY, 1)
const IDS = ['a', 'b', 'c'].map((letter) => `00000000-0000-5000-8000-00000000000${letter}`)
const suggestions = {
  intent: 'CREATE_CHECKLIST',
  score: null,
  entities: [],
  actions: [
    {
      id: 'the-list',
      type: 'CREATE_CHECKLIST',
      requiresConfirmation: true,
      data: { items: ['milk', 'eggs', 'two kilos of sugar'].map((text, index) => ({ id: IDS[index], text })) },
    },
  ],
}
let api: FakeApi

beforeEach(async () => {
  jest.useFakeTimers({ now: TODAY })
  api = new FakeApi()
  api.clock = TODAY.getTime()
  api.flags.suggestions = true
  api.suggestions = suggestions
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  photoLibrary.reset()
  locale.set(['en-US'], { uses24hourClock: false, firstWeekday: 1 })
  Object.assign(contacts, { available: true })
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})
afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const press = async (name: string | RegExp) => user.press(await button(name))
const field = (label: string) => screen.findByLabelText(label)
const write = async (label: string, text: string) => user.type(await field(label), text)
const replace = async (label: string, text: string) => {
  await user.clear(await field(label))
  await write(label, text)
}
const atHome = () => button(/What do you want to remember/)
const card = () => screen.queryByRole('heading', { name: 'Make a list too?' })
const edits = () => api.callsTo('PATCH', /^\/memories\//).map(({ body }) => body)
const only = (): Memory => {
  expect(api.memories.size).toBe(1)
  return [...api.memories.values()][0]!
}
const texts = () => only().checklist!.map(({ text }) => text)
const noNetwork = () => Promise.reject(new TypeError('Network request failed'))

async function signIn() {
  await write('Email', 'ana@example.com')
  await press('Send code')
  await write('Access code', '482163')
}
async function writeMemory(text = NOTE) {
  await renderRouter('./src/app')
  await press('Get started')
  await signIn()
  await atHome()
  await press('Save a memory')
  await write('Your memory · required', text)
}
/** Saves it and waits for the card. */
async function openCard(text = NOTE) {
  await writeMemory(text)
  await press('Save memory')
  await screen.findByRole('heading', { name: 'Make a list too?' })
}
const saved = async () => {
  expect(await screen.findByText('List saved.')).toBeOnTheScreen()
  expect(await atHome()).toBeOnTheScreen()
}

describe('the list that a memory has', () => {
  it('is corrected before saving it: an item changed, one removed, one more, and another date', async () => {
    await openCard()
    await replace('Item 1', 'oat milk')
    await press('Remove eggs')
    await press('Add an item')
    await write('Item 3', 'bread')
    await user.press(await screen.findByRole('switch', { name: /At a certain time/ }))
    expect(await screen.findByText('9:00 AM')).toBeOnTheScreen()
    expect(edits()).toEqual([])
    await press('Save list')
    await saved()
    expect(edits()).toHaveLength(1)
    expect(only().checklist).toMatchObject([
      { id: IDS[0], text: 'oat milk', completedAt: null },
      { id: IDS[2], text: 'two kilos of sugar' },
      { text: 'bread' },
    ])
    expect(only()).toMatchObject({ text: NOTE, task: { dueAt: atTime(TOMORROW, 9, 0).toISOString(), hasTime: true } })
    expect(phone.scheduled.size).toBe(1)
    expect(phone.asked).toBe(1)
  })

  it('can be saved without its date, and then nothing warns', async () => {
    await openCard()
    await press('Remove the date')
    expect(await screen.findByText('Without a date, you will not get a reminder.')).toBeOnTheScreen()
    await press('Save list')
    await saved()
    expect(only().task).toMatchObject({ dueAt: null, hasTime: false })
    expect(phone.scheduled.size).toBe(0)
  })

  it.each(['Do not save a list', 'Back'])('is dismissed with one tap on "%s", and the memory does not change', async (name) => {
    await openCard()
    const before = only()
    await press(name)
    expect(await atHome()).toBeOnTheScreen()
    expect(card()).toBeNull()
    expect(edits()).toEqual([])
    expect(only()).toEqual(before)
    expect(before).toMatchObject({ checklist: [], task: null })
  })

  it('respects the date that the person had chosen', async () => {
    await writeMemory()
    // The date of the words is offered while writing. Another one is chosen.
    await press(/^You wrote “Tomorrow”/)
    await press('Next month')
    await user.press(await screen.findByRole('radio', { name: /January 15/ }))
    await press(/^(Choose|OK|Done|Confirm|Use)/)
    await press('Save memory')
    await screen.findByRole('heading', { name: 'Make a list too?' })
    expect(screen.queryByRole('button', { name: /^You wrote/ })).toBeNull()
    const chosen = only().task
    expect(chosen).toMatchObject({ dueAt: endOfDay(new Date(2027, 0, 15)).toISOString(), hasTime: false })
    await press('Save list')
    await saved()
    expect(only().task).toEqual(chosen)
  })

  it('is not offered at the same time as the date of the words', async () => {
    await writeMemory()
    expect(await button(/^You wrote “Tomorrow”/)).toBeOnTheScreen()
    expect(card()).toBeNull()
    await press('Save memory')
    await screen.findByRole('heading', { name: 'Make a list too?' })
    expect(screen.queryByRole('button', { name: /^You wrote/ })).toBeNull()
  })

  it('has to have something, and nothing too long', async () => {
    await openCard()
    await replace('Item 1', 'x'.repeat(121))
    await press('Save list')
    expect(await screen.findByText('It is too long. Remove 1 character.')).toBeOnTheScreen()
    for (const name of [/^Remove x/, 'Remove eggs', 'Remove two kilos of sugar']) await press(name)
    await press('Save list')
    expect(await screen.findByText('The list is empty')).toBeOnTheScreen()
    expect(edits()).toEqual([])
  })

  it('is saved once, however many times it is pressed', async () => {
    await openCard()
    const save = await button('Save list')
    // Both arrive before the button is drawn again.
    await act(async () => {
      void fireEvent.press(save)
      void fireEvent.press(save)
    })
    await saved()
    expect(edits()).toHaveLength(1)
    expect(texts()).toHaveLength(3)
  })

  it('goes on top of the memory as it is after its photos', async () => {
    await writeMemory()
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    await press('Add photo')
    await press('Take a photo')
    await screen.findByLabelText('Photo 1 of 1')
    // Adding a photo is also a change.
    api.before = ({ method, path }) => {
      if (method === 'PUT') api.edit(path.split('/')[2]!, {})
    }
    await press('Save memory')
    await screen.findByRole('heading', { name: 'Make a list too?' })
    const { updatedAt } = only()
    await press('Save list')
    await saved()
    expect(edits()).toMatchObject([{ updatedAt }])
    expect(only().photos).toHaveLength(1)
  })
})

describe('when it cannot be saved, nothing of what was corrected is lost', () => {
  it('without a connection, and it can be tried again', async () => {
    await openCard()
    await replace('Item 1', 'oat milk')
    api.online = false
    await press('Save list')
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not save the list.*Your memory is saved, and the list is still here/)
    expect(await field('Item 1')).toHaveDisplayValue('oat milk')
    api.online = true
    await press('Save list')
    await saved()
    expect(texts()).toEqual(['oat milk', 'eggs', 'two kilos of sugar'])
  })

  it('after a lost answer, there is still one list and one reminder', async () => {
    await openCard()
    api.loseNextAnswer = true
    await press('Save list')
    await screen.findByRole('alert')
    expect(texts()).toHaveLength(3)
    const { updatedAt } = only()
    await press('Save list')
    await saved()
    // It was already there: nothing more was written.
    expect(only().updatedAt).toBe(updatedAt)
    expect(texts()).toEqual(['milk', 'eggs', 'two kilos of sugar'])
    expect(phone.scheduled.size).toBe(1)
  })

  it('after a lost answer, a later correction goes on top of it without asking', async () => {
    await openCard()
    api.loseNextAnswer = true
    await press('Save list')
    await screen.findByRole('alert')
    await replace('Item 1', 'oat milk')
    await press('Remove eggs')
    await press('Save list')
    await saved()
    expect(only().checklist!.map(({ id, text }) => [id, text])).toEqual([[IDS[0], 'oat milk'], [IDS[2], 'two kilos of sugar']])
  })

  it('after a lost answer, what was checked off elsewhere meanwhile stays checked off', async () => {
    await openCard()
    api.loseNextAnswer = true
    await press('Save list')
    await screen.findByRole('alert')
    const memory = only()
    api.edit(memory.id, { checklist: memory.checklist!.map((item, index) => ({ ...item, completedAt: index ? null : '2026-12-28T15:00:00.000Z' })) })
    await press('Save list')
    await saved()
    expect(only().checklist!.map(({ completedAt }) => completedAt !== null)).toEqual([true, false, false])
  })

  it('when the session ends, it waits as the changes of that memory', async () => {
    await openCard()
    await replace('Item 1', 'oat milk')
    // Until now it was nowhere on the phone.
    expect(JSON.stringify(await AsyncStorage.getItem('recuerda.drafts.v1'))).not.toContain('oat milk')
    api.endSessions()
    await press('Save list')
    expect(await screen.findByText('Sign in again')).toBeOnTheScreen()
    expect(await screen.findByText(/^Your list is not saved yet/)).toBeOnTheScreen()
    await press('Send code')
    await write('Access code', '482163')
    await atHome()
    await press(new RegExp(NOTE))
    await press('Edit memory')
    expect(await screen.findByText('Your changes are still here')).toBeOnTheScreen()
    expect(await field('Item 1')).toHaveDisplayValue('oat milk')
    await press('Save changes')
    await screen.findByText('Changes saved.')
    expect(texts()).toEqual(['oat milk', 'eggs', 'two kilos of sugar'])
    expect(only().task).toMatchObject({ dueAt: endOfDay(TOMORROW).toISOString(), hasTime: false })
  })

  it('if the person leaves while it is sent and it fails, it waits there too', async () => {
    await openCard()
    let fail = () => {}
    const waiting = new Promise<never>((_, reject) => (fail = () => reject(new TypeError('Network request failed'))))
    waiting.catch(() => {})
    api.before = ({ method }) => (method === 'PATCH' ? waiting : undefined)
    await press('Save list')
    await press('Back')
    await atHome()
    await act(async () => fail())
    api.before = () => {}
    await press(new RegExp(NOTE))
    await press('Edit memory')
    expect(await field('Item 3')).toHaveDisplayValue('two kilos of sugar')
  })

  it('if the memory was deleted elsewhere, it can be saved with it as a new one, only once', async () => {
    await openCard()
    await replace('Item 1', 'oat milk')
    api.memories.clear()
    await press('Save list')
    expect(await screen.findByText('It was deleted on another device')).toBeOnTheScreen()
    expect(await field('Item 1')).toHaveDisplayValue('oat milk')
    api.loseNextAnswer = true
    await press('Save as a new memory')
    await screen.findByRole('alert')
    await press('Save as a new memory')
    await saved()
    expect(only()).toMatchObject({ text: NOTE, task: { dueAt: endOfDay(TOMORROW).toISOString(), hasTime: false } })
    expect(texts()).toEqual(['oat milk', 'eggs', 'two kilos of sugar'])
    expect(phone.scheduled.size).toBe(1)
  })
})

describe('when the memory changed on another device while the card was open', () => {
  it('in something else, the list is added and the other change stays', async () => {
    await openCard()
    api.edit(only().id, { place: 'Market' })
    await press('Save list')
    await saved()
    expect(only().place).toBe('Market')
    expect(texts()).toHaveLength(3)
  })

  it('in its words, it says so and saves only after another tap', async () => {
    await openCard()
    await replace('Item 1', 'oat milk')
    api.edit(only().id, { text: 'Buy nothing' })
    await press('Save list')
    expect(await screen.findByText(/The latest version.*says: “Buy nothing”/)).toBeOnTheScreen()
    expect(await field('Item 1')).toHaveDisplayValue('oat milk')
    expect(texts()).toEqual([])
    await press('Save list')
    await saved()
    expect(only().text).toBe('Buy nothing')
    expect(texts()).toEqual(['oat milk', 'eggs', 'two kilos of sugar'])
  })

  it('with another list and another date, both lists are kept and that date is shown', async () => {
    await openCard()
    const friday = endOfDay(new Date(2027, 0, 1)).toISOString()
    api.edit(only().id, { checklist: [{ id: 'z', text: 'bread', completedAt: null }], task: { dueAt: friday, hasTime: false, completedAt: null } })
    await press('Save list')
    expect(await screen.findByText('It changed on another device')).toBeOnTheScreen()
    expect(await field('Item 1')).toHaveDisplayValue('bread')
    expect(await screen.findByText('Friday, Jan 1, 2027')).toBeOnTheScreen()
    await press('Save list')
    await saved()
    expect(texts()).toEqual(['bread', 'milk', 'eggs', 'two kilos of sugar'])
    expect(only().task).toMatchObject({ dueAt: friday })
    expect(phone.scheduled.size).toBe(1)
  })

  it('and it can still be dismissed with one tap', async () => {
    await openCard()
    api.edit(only().id, { text: 'Buy nothing' })
    await press('Save list')
    await screen.findByText('It changed on another device')
    await press('Do not save a list')
    await atHome()
    expect(only()).toMatchObject({ text: 'Buy nothing', checklist: [], task: null })
  })
})

describe('is offered only when it makes sense', () => {
  it('also on the web, where there are no contacts', async () => {
    Object.assign(contacts, { available: false })
    await openCard()
  })

  const goesHome = async () => {
    await press('Save memory')
    expect(await atHome()).toBeOnTheScreen()
    expect(card()).toBeNull()
    expect(edits()).toEqual([])
  }

  it('not with an API from before lists', async () => {
    await writeMemory()
    api.knowsLists = false
    await goesHome()
  })

  it('not if the person already wrote a list', async () => {
    await writeMemory()
    await press('Add a list')
    await write('Item 1', 'bread')
    await goesHome()
    expect(texts()).toEqual(['bread'])
  })

  it('not with the flag off, even if it arrives', async () => {
    api.flags.suggestions = false
    await writeMemory()
    await goesHome()
    expect(only()).toMatchObject({ checklist: [], task: null })
  })

  it.each([
    ['a story', 'Yesterday we bought milk, eggs and sugar', { intent: 'GENERAL_MEMORY', score: null, entities: [], actions: [] }],
    ['something ambiguous', 'Buy a gift for Ana and Luis', { intent: null, score: null, entities: [], actions: [] }],
  ])('not for %s', async (_, text, answer) => {
    api.suggestions = answer
    await writeMemory(text)
    await goesHome()
  })
})

it('writes the list in no log', async () => {
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) => jest.spyOn(console, name))
  await openCard()
  api.before = ({ method }) => (method === 'PATCH' ? noNetwork() : undefined)
  await press('Save list')
  await screen.findByRole('alert')
  await waitFor(() => expect(edits()).toHaveLength(1))
  expect(JSON.stringify(spies.flatMap(({ mock }) => mock.calls))).not.toMatch(/milk|sugar/)
})
