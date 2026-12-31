import { act, screen, waitFor } from '@testing-library/react-native'
import { linesOf, onlyDateIn } from '@/domain/chat'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import type { FakeApi } from './fakeApi'
import { proposed } from './fakeChat'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { speech } from './fakeSpeech'
import { ANA, BEA, button, choose, newPhone, open, press, TODAY, user, write } from './signedIn'

const t = en.chat
const MINE = `${ANA} `
let api: FakeApi

beforeEach(async () => {
  api = await newPhone({ agent: true, households: true })
  api.clock = TODAY.getTime()
})
afterEach(() => jest.useRealTimers())

const talk = async (words = en) => {
  await open(ANA, words)
  await press(words.chat.home)
}
const say = async (text: string, words = en) => {
  await write(words.chat.write, text)
  await press(words.chat.send)
}
const sent = () => api.callsTo('POST', '/chat/messages').map(({ body }) => body)

it('is only offered while it is on', async () => {
  api.flags.agent = false
  await open()
  await button(new RegExp(en.house.things))
  expect(screen.queryByRole('button', { name: t.home })).toBeNull()
})

it('answers, and opens the memory that it comes from', async () => {
  const { id } = api.add(ANA, { text: 'The passport is in the blue drawer' })
  api.chat.reply = () => ({ text: 'It is in the blue drawer.', sources: [{ memoryId: id, text: 'The passport is in the blue drawer' }] })
  await talk()
  expect(await screen.findByText(t.empty.title)).toBeOnTheScreen()
  expect(screen.getByText(t.empty.ai)).toBeOnTheScreen()
  await say('Where is the passport?')
  expect(await screen.findByText('It is in the blue drawer.')).toBeOnTheScreen()
  expect(screen.getByText('Where is the passport?')).toBeOnTheScreen()
  expect(sent()).toEqual([{ id: expect.any(String), language: 'en', timeZone: expect.any(String), content: { type: 'text', text: 'Where is the passport?' } }])
  await press('The passport is in the blue drawer')
  expect(await screen.findByText(en.memory.title)).toBeOnTheScreen()
})

it('shows all that would be saved, and nothing is saved until the person accepts it', async () => {
  const home = api.spaces.add('Home', { [ANA]: 'owner', [BEA]: 'member' })
  api.chat.reply = () => ({
    text: 'Look at it.', kind: 'confirm',
    actions: [api.chat.asks({ why: ['shared', 'replaces'], before: proposed({ text: 'Buy bread' }), after: proposed({ text: 'Buy bread and milk', person: 'Bea', checklist: ['bread', 'milk'], task: { dueAt: new Date(2026, 11, 29, 9).toISOString(), hasTime: true } }) })],
  })
  await talk()
  await choose('Home')
  await write(t.writeIn('Home'), 'Add milk')
  await press(t.send)
  expect(await screen.findByText(t.change)).toBeOnTheScreen()
  for (const seen of [t.shared, 'Buy bread', 'Buy bread and milk', 'Person: Bea', '• milk', `${t.when}: Tomorrow · 9:00 AM`]) expect(screen.getByText(seen)).toBeOnTheScreen()
  const lists = api.callsTo('GET', /^\/memories/).length
  await press(t.accept)
  expect(await screen.findByText(t.done)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: t.accept })).toBeNull()
  expect(sent()[1]).toMatchObject({ spaceId: home.id, content: { type: 'button', button: expect.stringMatching(/^accept:/) } })
  // The lists, and the reminders of the phone, know it at once.
  expect(api.callsTo('GET', /^\/memories/).length).toBeGreaterThan(lists)
})

it('leaves things as they are if the person says no, or if it is late', async () => {
  api.chat.reply = (text) => ({ text: 'Look at it.', actions: [api.chat.asks({ why: ['replaces'], before: null, after: proposed({ text }) }, text === 'late' ? TODAY.toISOString() : undefined)] })
  await talk()
  await say('late')
  expect(await screen.findByText(t.ended.expired)).toBeOnTheScreen()
  await say('Buy bread')
  await press(t.reject)
  expect(await screen.findByText(t.ended.cancelled)).toBeOnTheScreen()
})

it('says what went wrong with a button, and lets it be pressed again', async () => {
  api.chat.reply = (text) => ({ text: 'Look at it.', actions: [api.chat.asks({ why: ['shared'], before: null, after: proposed({ text }) })] })
  await talk()
  await say('Buy bread')
  await button(t.accept)
  api.before = ({ method, path }) => (method === 'POST' && path === '/chat/messages' ? { status: 409, body: { error: { code: 'conflict', message: 'It changed.' } } } : undefined)
  await press(t.accept)
  expect(await screen.findByText(t.changed)).toBeOnTheScreen()
  api.before = () => {}
  await press(t.accept)
  expect(await screen.findByText(t.done)).toBeOnTheScreen()
})

it('keeps what could not be sent, and sends the same message again', async () => {
  await talk()
  await screen.findByText(t.empty.title)
  api.online = false
  await say('The keys are in the box')
  expect(await screen.findByText(`${t.notSent} ${en.errors.offline}`)).toBeOnTheScreen()
  // It is still there after leaving.
  await press(en.system.back)
  await press(t.home)
  expect(await screen.findByText('The keys are in the box')).toBeOnTheScreen()
  api.online = true
  await press(t.again)
  expect(await screen.findByText('You said: The keys are in the box')).toBeOnTheScreen()
  const ids = sent().map(({ id }) => id)
  expect(new Set(ids).size).toBe(1)
  expect(screen.queryByText(new RegExp(t.notSent))).toBeNull()
})

it('lets what could not be sent be written again', async () => {
  await talk()
  await screen.findByText(t.empty.title)
  api.online = false
  await say('The kees are in the box')
  await press(t.edit)
  expect(screen.getByDisplayValue('The kees are in the box')).toBeOnTheScreen()
  expect(screen.queryByText(new RegExp(t.notSent))).toBeNull()
})

it('does not do twice what arrived without its answer', async () => {
  await talk()
  await screen.findByText(t.empty.title)
  api.before = ({ method }) => { api.loseNextAnswer = method === 'POST' }
  await say('Remind me to pay')
  api.before = () => {}
  // The answer was there: it is brought without asking anything of anyone.
  expect(await screen.findByText('You said: Remind me to pay')).toBeOnTheScreen()
  expect(api.chat.conversations.get(MINE)).toHaveLength(2)
})

it('waits for what is still being answered', async () => {
  api.chat.reply = () => null
  await talk()
  await say('Hello')
  expect(await screen.findByText(t.thinking)).toBeOnTheScreen()
  const { id } = api.chat.conversations.get(MINE)![0]!
  api.chat.add(MINE, { author: 'assistant', text: 'Here I am.', replyTo: id, reply: { kind: 'answer', sources: [], actions: [] } })
  await act(() => jest.advanceTimersByTimeAsync(4_000))
  expect(await screen.findByText('Here I am.')).toBeOnTheScreen()
  expect(screen.queryByText(t.thinking)).toBeNull()
})

it('keeps the conversation of each space apart, although it changes while it answers', async () => {
  const home = api.spaces.add('Home', { [ANA]: 'member', [BEA]: 'owner' })
  let answer = () => {}
  const ready = new Promise<void>((resolve) => { answer = resolve })
  api.before = ({ method, path }) => (method === 'POST' && path === '/chat/messages' ? ready : undefined)
  await talk()
  await say('My secret')
  await choose('Home')
  expect(await screen.findByText(t.empty.shared('Home'))).toBeOnTheScreen()
  await act(async () => answer())
  expect(screen.queryByText(/My secret/)).toBeNull()
  await choose(en.spaces.personal)
  expect(await screen.findByText('You said: My secret')).toBeOnTheScreen()
  expect(api.chat.conversations.has(`${ANA} ${home.id}`)).toBe(false)
})

it('stops showing a space that the person is no longer in', async () => {
  const home = api.spaces.add('Home', { [ANA]: 'member', [BEA]: 'owner' })
  api.chat.add(`${ANA} ${home.id}`, { author: 'assistant', text: 'The alarm code is 4411' })
  await talk()
  await choose('Home')
  expect(await screen.findByText('The alarm code is 4411')).toBeOnTheScreen()
  home.members = home.members.filter(({ email }) => email !== ANA)
  await write(t.writeIn('Home'), 'And the gate?')
  await press(t.send)
  await waitFor(() => expect(screen.queryByText('The alarm code is 4411')).toBeNull())
  expect(await screen.findByLabelText(t.write)).toBeOnTheScreen()
})

it('does not tell what was about a deleted memory', async () => {
  api.chat.add(MINE, { author: 'assistant', text: '', isErased: true })
  await talk()
  expect(await screen.findByText(t.erased)).toBeOnTheScreen()
})

it('brings what came before', async () => {
  for (let each = 1; each <= 35; each++) api.chat.add(MINE, { author: 'assistant', text: `Number ${each}.` })
  await talk()
  expect(await screen.findByText('Number 35.')).toBeOnTheScreen()
  expect(screen.queryByText('Number 5.')).toBeNull()
  await press(t.older)
  expect(await screen.findByText('Number 1.')).toBeOnTheScreen()
  expect(screen.getAllByText(/^Number/).map(({ children }) => children[0])).toEqual(Array.from({ length: 35 }, (_, each) => `Number ${each + 1}.`))
})

it('deletes the conversation after asking', async () => {
  await talk()
  await say('Hello')
  await screen.findByText('You said: Hello')
  await press(t.clear.open)
  expect(screen.getByText(t.clear.message)).toBeOnTheScreen()
  await press(t.clear.confirm)
  expect(await screen.findByText(t.empty.title)).toBeOnTheScreen()
  expect(api.chat.conversations.has(MINE)).toBe(false)
})

it('writes what it hears, to be read before it is sent', async () => {
  await talk()
  await press(t.speak)
  await waitFor(() => expect(speech.listening).toBe(true))
  await act(async () => speech.hear('buy bread', true))
  await act(async () => speech.end())
  expect(await screen.findByDisplayValue(/buy bread/i)).toBeOnTheScreen()
  expect(sent()).toEqual([])
  await press(t.send)
  expect(await screen.findByText(/You said: buy bread/i)).toBeOnTheScreen()
})

it('schedules on the phone the reminder that was made by talking', async () => {
  const at = new Date(2026, 11, 29, 9)
  api.chat.reply = (text) => {
    const { id } = api.add(ANA, { text, task: { dueAt: at.toISOString(), completedAt: null } })
    return { text: 'Done.', kind: 'done', actions: [{ ...api.chat.asks(null), status: 'done', memory: { id, text, due: { at: at.toISOString(), hasTime: true } }, buttons: [] }] }
  }
  await talk()
  await say('Remind me tomorrow at 9 to buy bread')
  expect(await screen.findByText(`${t.done} · Tomorrow · 9:00 AM`)).toBeOnTheScreen()
  // The phone asks for its permission, as when it is saved by hand.
  await waitFor(() => expect(phone.asked).toBe(1))
  expect(sent()[0]!.mentioned).toEqual({ at: at.toISOString(), hasTime: true })
  await waitFor(() => expect(phone.texts.join()).toContain('buy bread'))
})

it('speaks Spanish, and asks to be answered in it', async () => {
  locale.languages = ['es-BO']
  await talk(es)
  expect(await screen.findByText(es.chat.empty.title)).toBeOnTheScreen()
  await user.press(await button(es.chat.empty.examples[1]!))
  await press(es.chat.send)
  await screen.findByText(/^You said: Recuérdame/)
  expect(sent()[0]).toMatchObject({ language: 'es', mentioned: { hasTime: true } })
})

describe('what is shown', () => {
  const message = { id: 'a', author: 'person' as const, text: 'Hello', at: '2026-12-28T10:00:00.000Z', replyTo: null, isErased: false, reply: null }
  const at = Date.parse(message.at)

  it('offers to ask again when nobody can be answering any more', () => {
    expect(linesOf([message], [], at + 89_000)[0]!.waiting).toBe('thinking')
    expect(linesOf([message], [], at + 91_000)[0]!.waiting).toBe('forgotten')
  })

  it('reads a date only if there is one', () => {
    expect(onlyDateIn('Recuérdame mañana a las 9 pagar', 'es', TODAY)).toEqual({ at: new Date(2026, 11, 29, 9).toISOString(), hasTime: true })
    expect(onlyDateIn('Recuérdame mañana pagar y el viernes cobrar', 'es', TODAY)).toBeNull()
    expect(onlyDateIn('¿Dónde está el pasaporte?', 'es', TODAY)).toBeNull()
  })
})

it('says so when the phone will not warn', async () => {
  phone.answer = 'blocked'
  api.chat.reply = (text) => ({ text: 'Done.', actions: [{ ...api.chat.asks(null), status: 'done', memory: { id: 'x', text, due: { at: new Date(2026, 11, 29, 9).toISOString(), hasTime: true } }, buttons: [] }] })
  await talk()
  await say('Buy bread')
  expect(await button(en.reminders.blocked.title)).toBeOnTheScreen()
})
