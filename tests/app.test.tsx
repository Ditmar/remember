import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, cleanup, screen, userEvent, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { photoLibrary } from './fakePhotos'
import { speech } from './fakeSpeech'

const ANA = 'ana@example.com'
const DAY = 24 * 60 * 60 * 1000
const user = userEvent.setup()
let api: FakeApi

// Each test starts like a phone that has never opened the app.
beforeEach(async () => {
  api = new FakeApi()
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  speech.reset()
  photoLibrary.reset()
  locale.reset()
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const press = async (name: string | RegExp) => user.press(await button(name))
const heading = (name: string) => screen.findByRole('heading', { name })
const write = async (label: string, text: string) => user.type(await screen.findByLabelText(label), text)
const replace = async (label: string, text: string) => {
  await user.clear(await screen.findByLabelText(label))
  await write(label, text)
}
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString()

const openApp = () => renderRouter('./src/app')

async function signIn(email = ANA) {
  await press('Get started')
  await write('Email', email)
  await press('Send code')
  await write('Access code', '482163')
}

const english = { start: 'Get started', email: 'Email', send: 'Send code', code: 'Access code', home: /Add a memory/ }

/** In English, unless the words of another language are given. */
async function openSignedIn(words = english) {
  await openApp()
  await press(words.start)
  await write(words.email, ANA)
  await press(words.send)
  await write(words.code, '482163')
  await screen.findByRole('button', { name: words.home })
}

async function signOut() {
  await press('Settings')
  await press('Sign out')
  await heading('What matters deserves to be remembered.')
}

describe('signing in', () => {
  it('explains what is wrong, in the email and in the code', async () => {
    await openApp()
    await press('Get started')
    await write('Email', 'ana@')
    await press('Send code')
    expect(await screen.findByRole('alert')).toHaveTextContent(/It should look like/)
    expect(api.callsTo('POST', /^\/auth/)).toHaveLength(0)

    await replace('Email', ANA)
    await press('Send code')
    await write('Access code', '111111')
    expect(await screen.findByRole('alert')).toHaveTextContent(/That code is not right/)
    await replace('Access code', '482163')
    expect(await heading('What matters has a place')).toBeOnTheScreen()
  })

  it('makes people wait before sending another code, and lets them change the email', async () => {
    await openApp()
    await press('Get started')
    await write('Email', ANA)
    await press('Send code')
    expect(await button(/^Resend code in \d+ s$/)).toBeDisabled()
    await press('Change email')
    expect(await screen.findByLabelText('Email')).toHaveDisplayValue(ANA)
  })

  it('says so when the code cannot be sent', async () => {
    await openApp()
    await press('Get started')
    await write('Email', ANA)
    api.online = false
    await press('Send code')
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not send the code.*Check your connection/)
  })
})

describe('in the language of the phone', () => {
  it('speaks Spanish on a phone in Spanish, with its clock', async () => {
    locale.set(['es-BO', 'en-US'], { uses24hourClock: true, firstWeekday: 2 })
    await openApp()
    expect(await heading('Lo que importa merece ser recordado.')).toBeOnTheScreen()
    await press('Empezar')
    await write('Correo electrónico', 'ana@')
    await press('Enviar código')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Debe verse como/)
    await replace('Correo electrónico', ANA)
    await press('Enviar código')
    await write('Código de acceso', '482163')
    await press('Guardar mi primer recuerdo')
    await write('Tu recuerdo · obligatorio', 'Devolver el libro')
    await user.press(await screen.findByRole('switch', { name: 'Marcar como pendiente' }))
    await press('Agregar una fecha')
    await press('Mes siguiente')
    await user.press((await screen.findAllByRole('radio')).at(-1)!)
    await press('Usar esta fecha')
    await press('09:00')
    expect(screen.queryByRole('radio', { name: 'p. m.' })).toBeNull()
    await user.press(await screen.findByRole('radio', { name: 'Hora 18' }))
    await press('Usar esta hora')
    expect(await button('18:00')).toBeOnTheScreen()
    await press('Guardar recuerdo')

    expect(await screen.findByText('Recuerdo guardado. Ya puedes encontrarlo.')).toBeOnTheScreen()
    const body = api.callsTo('POST', '/memories')[0]?.body ?? {}
    expect(body.language).toBe('es')
    expect(new Date((body.task as { dueAt: string }).dueAt).getHours()).toBe(18)
    await waitFor(() => expect([...phone.scheduled.values()][0]?.content.title).toBe('Querías recordar'))
  })

  it('changes at once when another language is chosen', async () => {
    locale.set(['es-ES'], { uses24hourClock: true, firstWeekday: 2 })
    await openSignedIn({
      start: 'Empezar',
      email: 'Correo electrónico',
      send: 'Enviar código',
      code: 'Código de acceso',
      home: /Añade un recuerdo/,
    })
    await press('Ajustes')
    await user.press(await screen.findByRole('radio', { name: 'English' }))
    expect(await heading('Settings')).toBeOnTheScreen()
    await user.press(await screen.findByRole('tab', { name: 'Home' }))
    expect(await button(/Add a memory/)).toBeOnTheScreen()
  })

  it('is in English when the phone has a language the app does not, but memories keep that one', async () => {
    locale.set(['pt-BR'], { uses24hourClock: true, firstWeekday: 1 })
    await openSignedIn()
    await press('Save my first memory')
    await write('Your memory · required', 'As chaves estão na gaveta')
    await press('Save memory')
    await button(/As chaves estão na gaveta/)
    expect(api.callsTo('POST', '/memories')[0]?.body.language).toBe('pt')
  })
})

describe('signing in without email verification', () => {
  const enter = async () => {
    await openApp()
    await press('Get started')
    await write('Email', ANA)
  }

  it('only asks for the email', async () => {
    api.flags.emailVerification = false
    await enter()
    await press('Continue')
    expect(await heading('What matters has a place')).toBeOnTheScreen()
    expect(api.callsTo('POST', '/auth/codes')).toHaveLength(0)
  })

  it('asks for the code if the email was verified before', async () => {
    api.flags.emailVerification = false
    api.verified.add(ANA)
    await enter()
    await press('Continue')
    await write('Access code', '482163')
    expect(await heading('What matters has a place')).toBeOnTheScreen()
  })

  it('follows a change made while the app was open', async () => {
    await enter()
    api.flags.emailVerification = false
    await press('Send code')
    expect(await heading('What matters has a place')).toBeOnTheScreen()
    await signOut()
    api.flags.emailVerification = true
    await press('Get started')
    await write('Email', ANA)
    await press('Continue')
    expect(await screen.findByLabelText('Access code')).toBeOnTheScreen()
  })

  it('says so when there is no connection', async () => {
    api.flags.emailVerification = false
    await enter()
    api.online = false
    await press('Continue')
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not sign you in.*Check your connection/)
  })
})

describe('writing', () => {
  it('saves a memory with its details and a date, and shows it at the start', async () => {
    await openSignedIn()
    await press('Save my first memory')
    await write('Your memory · required', 'I lent my ladder to Carlos')
    await press('Add person')
    await write('Person', 'Carlos')
    await user.press(await screen.findByRole('switch', { name: 'Mark as pending' }))
    await press('Add a date')
    await press('Next month')
    const days = await screen.findAllByRole('radio')
    await user.press(days.at(-1)!)
    await press('Use this date')
    await press(/9:00 AM/)
    await user.press(await screen.findByRole('radio', { name: 'Hour 2' }))
    await user.press(await screen.findByRole('radio', { name: 'Minutes 30' }))
    await user.press(await screen.findByRole('radio', { name: 'PM' }))
    await press('Use this time')
    await press('Save memory')

    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    expect(await button(/I lent my ladder to Carlos/)).toBeOnTheScreen()
    const body = api.callsTo('POST', '/memories')[0]?.body ?? {}
    expect(body).toMatchObject({ text: 'I lent my ladder to Carlos', person: 'Carlos', place: null, item: null })
    const dueAt = new Date((body.task as { dueAt: string }).dueAt)
    expect([dueAt.getHours(), dueAt.getMinutes()]).toEqual([14, 30])
  })

  it('saves each memory in the language of the phone, or the one chosen in Settings', async () => {
    await openSignedIn()
    await press('Save my first memory')
    await write('Your memory · required', 'The keys are in the drawer')
    await press('Save memory')
    await button(/The keys are in the drawer/)
    await press('Settings')
    await user.press(await screen.findByRole('radio', { name: 'Español' }))
    await user.press(await screen.findByRole('tab', { name: 'Inicio' }))
    await press('Guardar un recuerdo')
    await write('Tu recuerdo · obligatorio', 'Las llaves están en el cajón')
    await press('Guardar recuerdo')
    await button(/Las llaves están en el cajón/)
    expect(api.callsTo('POST', '/memories').map((call) => call.body.language)).toEqual(['en', 'es'])
  })

  it('does not send an empty memory', async () => {
    await openSignedIn()
    await press('Save a memory')
    await press('Save memory')
    expect(await screen.findByRole('alert')).toHaveTextContent('Write something you want to remember.')
    expect(api.callsTo('POST', '/memories')).toHaveLength(0)
  })

  it('keeps the text without a connection, and tries again with the same id', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'The keys are in the drawer')
    api.online = false
    await press('Save memory')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Your text is still here/)
    api.online = true
    await press('Save memory')
    await button(/The keys are in the drawer/)
    const ids = api.callsTo('POST', '/memories').map((call) => call.body.id)
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(1)
  })

  it('keeps the draft when the person leaves and when the app is closed', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'Half a mem')
    await press('Back')
    expect(await screen.findByText('Your draft is kept on this device.')).toBeOnTheScreen()
    await cleanup()

    await openApp()
    await press('Continue your draft')
    expect(await screen.findByLabelText('Your memory · required')).toHaveDisplayValue('Half a mem')
    await press('Discard the draft')
    expect(await screen.findByLabelText('Your memory · required')).toHaveDisplayValue('')
  })
})

describe('editing', () => {
  const openEdit = async () => {
    const memory = api.add(ANA, { text: 'I lent my ladder', person: 'Carlos' })
    await openSignedIn()
    await press(/I lent my ladder/)
    await press('Edit memory')
    await screen.findByLabelText('Your memory · required')
    return memory
  }

  it('sends only what changed, and the version it comes from', async () => {
    const memory = await openEdit()
    await replace('Your memory · required', 'I lent my big ladder')
    await press('Save changes')
    expect(await screen.findByText('Changes saved.')).toBeOnTheScreen()
    expect(await screen.findByText('I lent my big ladder')).toBeOnTheScreen()
    expect(api.callsTo('PATCH', /./)[0]?.body).toEqual({
      text: 'I lent my big ladder',
      language: 'en',
      updatedAt: memory.updatedAt,
    })
  })

  it('keeps the language of the text when only a detail changes', async () => {
    const memory = await openEdit()
    await replace('Person', 'Carla')
    await press('Save changes')
    expect(await screen.findByText('Changes saved.')).toBeOnTheScreen()
    expect(api.callsTo('PATCH', /./)[0]?.body).toEqual({ person: 'Carla', updatedAt: memory.updatedAt })
  })

  it('does not lose anything if it changed on another device', async () => {
    const memory = await openEdit()
    await replace('Your memory · required', 'I lent my big ladder')
    api.edit(memory.id, { person: 'Carla', text: 'I lent my old ladder' })
    await press('Save changes')
    expect(await screen.findByText('It changed on another device')).toBeOnTheScreen()
    expect(screen.getByText(/I lent my old ladder/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Your memory · required')).toHaveDisplayValue('I lent my big ladder')

    await press('Save mine')
    await screen.findByText('Changes saved.')
    // The person was changed only on the other device, so it stays.
    expect(api.memories.get(memory.id)).toMatchObject({ text: 'I lent my big ladder', person: 'Carla' })
  })

  it('can take the latest version instead', async () => {
    const memory = await openEdit()
    await replace('Your memory · required', 'I lent my big ladder')
    api.edit(memory.id, { text: 'I lent my old ladder' })
    await press('Save changes')
    await press('Use the latest version')
    expect(await screen.findByLabelText('Your memory · required')).toHaveDisplayValue('I lent my old ladder')
    expect(api.memories.get(memory.id)?.text).toBe('I lent my old ladder')
  })

  it('can save it as a new memory if it was deleted on another device', async () => {
    const memory = await openEdit()
    await replace('Your memory · required', 'I lent my big ladder')
    api.memories.delete(memory.id)
    await press('Save changes')
    await press('Save as a new memory')
    await button(/I lent my big ladder/)
    expect([...api.memories.keys()]).not.toContain(memory.id)
  })

  it('keeps unsaved changes, and says so', async () => {
    await openEdit()
    await write('Your memory · required', ' to Carlos')
    await press('Back')
    expect(await screen.findByText(/Your changes are not saved yet/)).toBeOnTheScreen()
    await press('Edit memory')
    expect(await screen.findByLabelText('Your memory · required')).toHaveDisplayValue('I lent my ladder to Carlos')
  })
})

describe('what is pending', () => {
  const openPending = async () => {
    await openSignedIn()
    await user.press(await screen.findByRole('tab', { name: 'Memories' }))
    await user.press(await screen.findByRole('radio', { name: 'Pending' }))
  }

  it('is marked as done, and undone', async () => {
    const memory = api.add(ANA, { text: 'Return the book', task: { dueAt: inDays(-1), completedAt: null } })
    await openPending()
    await user.press(await screen.findByRole('checkbox', { name: 'Done: Return the book' }))
    await screen.findByText('Done. It is no longer pending.')
    await waitFor(() => expect(screen.queryByRole('checkbox')).toBeNull())
    expect(api.memories.get(memory.id)?.task?.completedAt).toBeTruthy()

    await press('Undo')
    expect(await screen.findByRole('checkbox', { name: 'Done: Return the book' })).not.toBeChecked()
    expect(api.memories.get(memory.id)?.task?.completedAt).toBeNull()
  })

  it('goes back to how it was if it cannot be changed', async () => {
    api.add(ANA, { text: 'Return the book', task: { dueAt: inDays(-1), completedAt: null } })
    await openPending()
    const checkbox = await screen.findByRole('checkbox', { name: 'Done: Return the book' })
    api.online = false
    await user.press(checkbox)
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not change it/)
    expect(screen.getByRole('checkbox', { name: 'Done: Return the book' })).not.toBeChecked()
  })

  it('has its own list, by date', async () => {
    api.add(ANA, { text: 'Ask for a quote', task: { dueAt: null, completedAt: null } })
    api.add(ANA, { text: 'Pick up my suit', task: { dueAt: inDays(5), completedAt: null } })
    api.add(ANA, { text: 'Return the book', task: { dueAt: inDays(-5), completedAt: null } })
    await openSignedIn()
    await user.press(await screen.findByRole('tab', { name: 'Memories' }))
    await user.press(await screen.findByRole('radio', { name: 'Pending' }))
    expect(await screen.findByText('3 things to do')).toBeOnTheScreen()
    for (const title of ['Overdue', 'Upcoming', 'No date']) expect(screen.getByRole('heading', { name: title })).toBeOnTheScreen()
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull()
  })

  it('is summed up at the start, today first', async () => {
    const now = new Date()
    const tonight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString()
    api.add(ANA, { text: 'Return the book', task: { dueAt: inDays(-5), completedAt: null } })
    api.add(ANA, { text: 'Pick up my papers', task: { dueAt: tonight, completedAt: null } })
    api.add(ANA, { text: 'Pick up my suit', task: { dueAt: inDays(5), completedAt: null } })
    await openSignedIn()
    expect(await heading('Pending')).toBeOnTheScreen()
    expect(screen.getByLabelText('3 things to do')).toHaveTextContent('3')
    const due = screen.getAllByRole('button', { name: /( · Pending|Overdue · )/ }).map((card) => card.props['aria-label'] ?? card.props.accessibilityLabel)
    expect(due).toEqual([expect.stringMatching(/^Pick up my papers/), expect.stringMatching(/^Return the book/)])
    await press('See all that is pending')
    expect(await screen.findByText('3 things to do')).toBeOnTheScreen()
  })

  it('says so at the start when there is nothing for today', async () => {
    api.add(ANA, { text: 'I lent my ladder' })
    await openSignedIn()
    expect(await screen.findByText('Nothing for today')).toBeOnTheScreen()
  })

  it('can be seen in a calendar, one day at a time', async () => {
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 15, 14, 30)
    const name = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    api.add(ANA, { text: 'Ask for a quote', task: { dueAt: null, completedAt: null } })
    const suit = api.add(ANA, { text: 'Pick up my suit', task: { dueAt: next.toISOString(), completedAt: null } })
    await openPending()
    await user.press(await screen.findByRole('radio', { name: 'Calendar' }))
    // It starts today, and what has no date is always there.
    expect(await screen.findByText('Nothing to do that day.')).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: `${name(now)}. Today` })).toBeChecked()
    expect(await button(/^Ask for a quote/)).toBeOnTheScreen()
    expect(screen.queryByText('Pick up my suit')).toBeNull()

    // Another month opens on its first day with something.
    await press('Next month')
    expect(screen.getByRole('radio', { name: `${name(next)}. Upcoming` })).toBeChecked()
    expect(screen.getByText('1 with a date')).toBeOnTheScreen()
    expect(screen.getByText('1 pending')).toBeOnTheScreen()
    await user.press(await screen.findByRole('checkbox', { name: 'Done: Pick up my suit' }))
    expect(await screen.findByText('Nothing to do that day.')).toBeOnTheScreen()
    expect(api.memories.get(suit.id)?.task?.completedAt).toBeTruthy()

    await press('Previous month')
    expect(screen.getByRole('radio', { name: `${name(now)}. Today` })).toBeChecked()
    await user.press(screen.getByRole('radio', { name: 'List' }))
    expect(await heading('No date')).toBeOnTheScreen()
  })

  it('has every day in the calendar, however many there are', async () => {
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 15, 14, 30).toISOString()
    for (let number = 1; number <= 40; number++) api.add(ANA, { text: `Task ${number}`, task: { dueAt: next, completedAt: null } })
    await openPending()
    await user.press(await screen.findByRole('radio', { name: 'Calendar' }))
    await press('Next month')
    expect(await screen.findByText('40 with a date')).toBeOnTheScreen()
  })
})

describe('reminders', () => {
  const task = (days: number) => ({ dueAt: inDays(days), completedAt: null })
  const settings = async () => {
    await press('Settings')
    return screen.findByRole('switch', { name: 'Remind me' })
  }

  it('asks for permission on saving the first date, and schedules it', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'Return the book')
    await user.press(await screen.findByRole('switch', { name: 'Mark as pending' }))
    expect(screen.queryByText(/You will get a reminder/)).toBeNull()
    await press('Add a date')
    await press('Next month')
    await user.press((await screen.findAllByRole('radio')).at(-1)!)
    await press('Use this date')
    expect(await screen.findByText(/You will get a reminder.*your phone will ask/)).toBeOnTheScreen()
    expect(phone.asked).toBe(0)
    await press('Save memory')
    await screen.findByText('Memory saved. You can find it now.')
    await waitFor(() => expect(phone.texts).toEqual(['Return the book']))
    expect(phone.asked).toBe(1)
    const [memory] = [...api.memories.values()]
    expect([...phone.scheduled.values()][0]).toMatchObject({
      identifier: memory?.id,
      at: Date.parse(memory?.task?.dueAt ?? ''),
    })
  })

  it('does not ask for a memory without a date', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'The keys are in the drawer')
    await press('Save memory')
    await screen.findByText('Memory saved. You can find it now.')
    expect(phone.asked).toBe(0)
  })

  it('brings those saved on other devices, also beyond the first page', async () => {
    phone.permission = 'granted'
    for (let day = -35; day < 0; day++) api.add(ANA, { text: `Past ${day}`, task: task(day) })
    api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    api.add(ANA, { text: 'Ask for a quote', task: { dueAt: null, completedAt: null } })
    await openSignedIn()
    await waitFor(() => expect(phone.texts).toEqual(['Pick up my suit']))
  })

  it('cancels it when it is done, even if the connection is lost right after', async () => {
    phone.permission = 'granted'
    const memory = api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
    await press(/Pick up my suit/)
    api.before = ({ method }) => {
      if (method === 'GET') throw new TypeError('Network request failed')
    }
    await press('Mark as done')
    await waitFor(() => expect(phone.scheduled.size).toBe(0))
    expect(api.memories.get(memory.id)?.task?.completedAt).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark as pending again' })).toBeEnabled(), { timeout: 4000 })
    await press('Mark as pending again')
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
  })

  it('stays when the app is opened without a connection', async () => {
    phone.permission = 'granted'
    api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
    await cleanup()
    api.online = false
    const cancel = jest.spyOn(phone.module, 'cancelScheduledNotificationAsync')
    await openApp()
    await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(cancel).not.toHaveBeenCalled()
    expect(phone.texts).toEqual(['Pick up my suit'])
    cancel.mockRestore()
  })

  it('cancels it when the memory is deleted', async () => {
    phone.permission = 'granted'
    api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
    await press(/Pick up my suit/)
    await press('Delete memory')
    await press('Delete')
    await waitFor(() => expect(phone.scheduled.size).toBe(0))
  })

  it('opens the memory that was pressed, also when that opens the app', async () => {
    phone.permission = 'granted'
    const suit = api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    const book = api.add(ANA, { text: 'Return the book', task: task(6) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(2))
    phone.ring(suit.id)
    await act(async () => phone.press(suit.id))
    expect(await heading('Your memory')).toBeOnTheScreen()
    expect(screen).toHavePathname(`/memory/${suit.id}`)
    await cleanup()

    phone.ring(book.id)
    phone.press(book.id)
    await openApp()
    expect(await heading('Your memory')).toBeOnTheScreen()
    expect(screen).toHavePathname(`/memory/${book.id}`)
    await cleanup()

    // Only once.
    await openApp()
    expect(await button(/Add a memory/)).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
  })

  it('leaves nothing on the phone for the next account', async () => {
    phone.permission = 'granted'
    const memory = api.add(ANA, { text: 'A secret of Ana', task: task(5) })
    api.add(ANA, { text: 'Another secret', task: task(6) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(2))
    phone.ring(memory.id)
    await signOut()
    await waitFor(() => expect([phone.scheduled.size, phone.arrived.size]).toEqual([0, 0]))
  })

  it('can be turned off and on', async () => {
    phone.permission = 'granted'
    api.add(ANA, { text: 'Pick up my suit', task: task(5) })
    await openSignedIn()
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
    const remind = await settings()
    expect(remind).toBeChecked()
    await user.press(remind)
    await waitFor(() => expect(phone.scheduled.size).toBe(0))
    await cleanup()
    await openApp()
    const again = await settings()
    expect(again).not.toBeChecked()
    await user.press(again)
    await waitFor(() => expect(phone.scheduled.size).toBe(1))
  })

  it('explains it when the phone blocks them', async () => {
    phone.answer = 'blocked'
    await openSignedIn()
    await user.press(await settings())
    expect(await button('Your phone is blocking reminders')).toBeOnTheScreen()
    expect(phone.asked).toBe(1)
  })

  describe('of what others share', () => {
    beforeEach(() => {
      phone.permission = 'granted'
      phone.token = 'ExponentPushToken[ana]'
      api.flags.serverNotifications = true
    })
    const known = () => api.devices.get(ANA)
    const calls = () => api.callsTo('PUT', '/devices/current').length

    it('tells the API how to warn this phone, once, without the words of the memories', async () => {
      await openSignedIn()
      await waitFor(() => expect(known()).toEqual({ ...known(), token: phone.token, language: 'en', showsContent: false }))
      expect(known()?.timeZone).toBe('America/La_Paz')
      await settings()
      expect(calls()).toBe(1)
      locale.timeZone = 'Europe/Madrid'
      const remind = await screen.findByRole('switch', { name: 'Remind me' })
      await user.press(remind)
      await waitFor(() => expect(known()).toBeUndefined())
      await user.press(remind)
      await waitFor(() => expect(known()?.timeZone).toBe('Europe/Madrid'))
    })

    it('says nothing to an API that does not do it, nor from a phone that can not be reached', async () => {
      api.flags.serverNotifications = false
      await openSignedIn()
      await settings()
      expect(api.callsTo('PUT', '/devices/current')).toHaveLength(0)
      expect(screen.queryByRole('switch', { name: 'Show what shared reminders say' })).toBeNull()
      await cleanup()
      api.flags.serverNotifications = true
      phone.token = null
      await openApp()
      await settings()
      expect(api.callsTo('PUT', '/devices/current')).toHaveLength(0)
      expect(api.callsTo('DELETE', '/devices/current')).toHaveLength(0)
    })

    it('shows the words only if the person wants, and forgets it for the next account', async () => {
      await openSignedIn()
      await settings()
      const show = await screen.findByRole('switch', { name: 'Show what shared reminders say' })
      expect(show).not.toBeChecked()
      await user.press(show)
      await waitFor(() => expect(known()?.showsContent).toBe(true))
      await press('Sign out')
      await heading('What matters deserves to be remembered.')
      expect(known()).toBeUndefined()
      await signIn('luis@example.com')
      await waitFor(() => expect(api.devices.get('luis@example.com')?.showsContent).toBe(false))
    })

    it('is told that they were turned off, even without a connection and after closing the app', async () => {
      await openSignedIn()
      await waitFor(() => expect(known()).toBeTruthy())
      const remind = await settings()
      api.online = false
      await user.press(remind)
      await cleanup()
      expect(known()).toBeTruthy()
      api.online = true
      await openApp()
      await waitFor(() => expect(known()).toBeUndefined())
    })

    it('opens the memory of a warning from the API, and leaves the warning there', async () => {
      const memory = api.add(ANA, { text: 'Buy the bread' })
      await openSignedIn()
      phone.receive('from-api', { memoryId: memory.id, owner: `user-${ANA}` })
      await press('Settings')
      expect(phone.arrived.has('from-api')).toBe(true)
      await act(async () => phone.press('from-api'))
      expect(await heading('Your memory')).toBeOnTheScreen()
      expect(screen).toHavePathname(`/memory/${memory.id}`)
    })

    it('takes the warnings from the API away on signing out', async () => {
      const memory = api.add(ANA, { text: 'Buy the bread' })
      await openSignedIn()
      phone.receive('from-api', { memoryId: memory.id, owner: `user-${ANA}` })
      await signOut()
      await waitFor(() => expect(phone.arrived.size).toBe(0))
    })
  })
})

describe('photos', () => {
  const photo = (number: number, total: number) => screen.findAllByLabelText(new RegExp(`^Photo \\d of ${total}$`)).then((all) => all[number - 1])
  const sent = () =>
    api.callsTo('PUT', /\/photos\//).map(({ file }) => new TextDecoder().decode(file?.data as Uint8Array))
  const startWriting = async (text = 'The car is on level 3') => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', text)
  }

  it('adds the ones taken and chosen, smaller, and sends them with the memory', async () => {
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    photoLibrary.state.chosen = ['file:///gallery/a.heic', 'file:///gallery/b.jpg']
    await startWriting()
    await press('Add photo')
    await press('Take a photo')
    await press('Add photo')
    await press('Choose from your photos')
    expect(photoLibrary.state.limits).toEqual([3])
    expect(await screen.findAllByLabelText(/^Photo \d of 3$/)).toHaveLength(3)
    expect(photoLibrary.state.resized).toEqual([{ width: 1600 }, { width: 1600 }, { width: 1600 }])
    await press('Remove Photo 2 of 3')
    await photo(2, 2)
    expect(api.callsTo('PUT', /\/photos\//)).toHaveLength(0)

    await press('Save memory')
    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    expect(sent()).toEqual([photoLibrary.saved('file:///camera/1.jpg'), photoLibrary.saved('file:///gallery/b.jpg')])
    expect(api.callsTo('PUT', /\/photos\//).every(({ file }) => file?.type === 'image/jpeg')).toBe(true)
    await press(/The car is on level 3.*With photo/)
    expect(await screen.findAllByLabelText(/^Photo \d of 2$/)).toHaveLength(2)
  })

  it('can be added right after opening the form', async () => {
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    await openSignedIn()
    await press(/Add a memory/)
    await press('Add photo')
    await press('Take a photo')
    expect(await photo(1, 1)).toBeOnTheScreen()
  })

  it('removes a saved one when the changes are saved, and not before', async () => {
    const memory = api.add(ANA, {
      text: 'The car is on level 3',
      photos: [
        { id: 'photo-1', url: 'https://photos.test/photo-1' },
        { id: 'photo-2', url: 'https://photos.test/photo-2' },
      ],
    })
    await openSignedIn()
    await press(/The car is on level 3/)
    await press('Edit memory')
    await press('Remove Photo 1 of 2')
    expect(api.callsTo('DELETE', /\/photos\//)).toHaveLength(0)
    await press('Save changes')
    expect(await screen.findByText('Changes saved.')).toBeOnTheScreen()
    expect(api.callsTo('DELETE', /\/photos\//).map(({ path }) => path)).toEqual([`/memories/${memory.id}/photos/photo-1`])
    expect(api.callsTo('PATCH', /^\/memories/)).toHaveLength(0)
    expect(api.memories.get(memory.id)?.photos.map(({ id }) => id)).toEqual(['photo-2'])
    expect(await screen.findAllByLabelText(/^Photo 1 of 1$/)).toHaveLength(1)
  })

  it('sends them again with the same ids when the connection fails', async () => {
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    await startWriting()
    await press('Add photo')
    await press('Take a photo')
    await photo(1, 1)
    api.before = ({ method }) => (method === 'PUT' ? Promise.reject(new TypeError('Network request failed')) : undefined)
    await press('Save memory')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Your text is still here/)
    api.before = () => {}
    await press('Save memory')
    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    const paths = api.callsTo('PUT', /\/photos\//).map(({ path }) => path)
    expect(paths).toHaveLength(2)
    expect(new Set(paths).size).toBe(1)
    expect([...api.memories.values()].map(({ photos }) => photos.length)).toEqual([1])
  })

  it('adds no more than a memory can have', async () => {
    photoLibrary.state.chosen = ['a', 'b', 'c', 'd', 'e'].map((name) => `file:///gallery/${name}.jpg`)
    await startWriting()
    await press('Add photo')
    await press('Choose from your photos')
    expect(await screen.findByText('A memory can have up to 4 photos')).toBeOnTheScreen()
    expect(await screen.findAllByLabelText(/^Photo \d of 4$/)).toHaveLength(4)
    expect(screen.queryByRole('button', { name: /^(Add photo|Take a photo)$/ })).toBeNull()
  })

  it('explains what to do when the camera is not allowed', async () => {
    photoLibrary.state.cameraAllowed = false
    await startWriting()
    await press('Add photo')
    await press('Take a photo')
    expect(await screen.findByText('The camera is not allowed')).toBeOnTheScreen()
    expect(await button('Open settings')).toBeOnTheScreen()
  })

  it('says so when a photo of an old draft is no longer on the phone', async () => {
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    await startWriting()
    await press('Add photo')
    await press('Take a photo')
    await photo(1, 1)
    photoLibrary.state.cleared.add(photoLibrary.saved('file:///camera/1.jpg'))
    await press('Save memory')
    expect(await screen.findByText('Saved, but one photo was no longer on this phone. Add it again.')).toBeOnTheScreen()
    expect(api.callsTo('PUT', /\/photos\//)).toHaveLength(0)
  })

  it('is not offered when the API cannot keep them, but saved ones can be removed', async () => {
    api.flags.photos = false
    api.add(ANA, { text: 'The car is on level 3', photos: [{ id: 'photo-1', url: 'https://photos.test/photo-1' }] })
    await openSignedIn()
    await press('Save a memory')
    await screen.findByLabelText('Your memory · required')
    expect(screen.queryByRole('button', { name: /^(Add photo|Take a photo)$/ })).toBeNull()
    await press('Back')
    await press(/The car is on level 3/)
    await press('Edit memory')
    expect(await button('Remove Photo 1 of 1')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /^(Add photo|Take a photo)$/ })).toBeNull()
  })
})

it('saves a memory with the day that was chosen', async () => {
  await openSignedIn()
  await press(/Add a memory/)
  await user.press(await screen.findByRole('switch', { name: 'Mark as pending' }))
  await press('Add a date')
  await press('Next month')
  await user.press((await screen.findAllByRole('radio')).at(-1)!)
  await press('Use this date')
  expect(await screen.findByRole('switch', { name: 'Mark as pending' })).toBeChecked()
  await write('Your memory · required', 'Return the book')
  await press('Save memory')
  await screen.findByText('Memory saved. You can find it now.')
  expect([...api.memories.values()][0]?.task?.dueAt).toBeTruthy()
})

it('offers a photo, a person and a place, and keeps the item of an older memory', async () => {
  const memory = api.add(ANA, { text: 'I lent my ladder', item: 'Ladder' })
  await openSignedIn()
  await press('Save a memory')
  for (const name of ['Add photo', 'Add person', 'Add place']) expect(await button(name)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Add item' })).toBeNull()
  await press('Back')
  await press(/I lent my ladder/)
  await press('Edit memory')
  expect(await screen.findByLabelText('Item')).toHaveDisplayValue('Ladder')
  await replace('Item', 'Old ladder')
  await press('Save changes')
  await screen.findByText('Changes saved.')
  expect(api.memories.get(memory.id)?.item).toBe('Old ladder')
})

describe('a date in the words', () => {
  const tomorrowAt = (hours: number, minutes: number) => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hours, minutes).toISOString()
  }

  it('is offered, and the calendar confirms it before it is used', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'Tomorrow at 3:30 pm I have to go to the dentist')
    await press(/^You wrote “Tomorrow at 3:30 pm”\. Add the date: Tomorrow · 3:30 PM/)
    await press('Use this date')
    expect(await screen.findByRole('switch', { name: 'Mark as pending' })).toBeChecked()
    expect(screen.queryByRole('button', { name: /^You wrote/ })).toBeNull()
    await press('Save memory')
    await screen.findByText('Memory saved. You can find it now.')
    expect(api.callsTo('POST', '/memories')[0]?.body).toMatchObject({
      text: 'Tomorrow at 3:30 pm I have to go to the dentist',
      task: { dueAt: tomorrowAt(15, 30) },
    })
  })

  it('is never applied by itself, and can be dismissed', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'Tomorrow call Ana')
    await press('Do not add this date')
    expect(screen.queryByRole('button', { name: /^You wrote/ })).toBeNull()
    await press('Save memory')
    await screen.findByText('Memory saved. You can find it now.')
    expect(api.callsTo('POST', '/memories')[0]?.body).toMatchObject({ task: null })
  })

  it('counts from when the memory was saved, unless its words change', async () => {
    // Saved weeks ago: that tomorrow has passed.
    api.add(ANA, { text: 'Tomorrow I have the dentist' })
    await openSignedIn()
    await press(/Tomorrow I have the dentist/)
    await press('Edit memory')
    await screen.findByLabelText('Your memory · required')
    // Longer than the suggestion waits for the person to stop writing.
    await act(async () => jest.advanceTimersByTime(500))
    expect(screen.queryByRole('button', { name: /^You wrote/ })).toBeNull()
    await write('Your memory · required', ' at 9 am')
    expect(await button(/^You wrote “Tomorrow”\. Add the date: Tomorrow · 9:00 AM/)).toBeOnTheScreen()
  })
})

describe('searching', () => {
  it('finds the original words, and points at the person', async () => {
    api.add(ANA, { text: 'I lent my ladder to Carlos on Sunday', person: 'Carlos' })
    await openSignedIn()
    await user.press(await screen.findByRole('tab', { name: 'Search' }))
    await press('Who did I lend my ladder to?')
    expect(await button(/^Best match\. I lent my ladder to Carlos on Sunday/)).toBeOnTheScreen()
    expect(screen.getByText('Carlos')).toBeOnTheScreen()
    expect(screen.queryByText('Limited search')).toBeNull()
  })

  it('brings the to-dos of the day it asks about, by their date and not their words', async () => {
    const now = new Date()
    const tomorrow = (hours: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hours).toISOString()
    api.add(ANA, { text: 'Go to the dentist', task: { dueAt: tomorrow(15), completedAt: null } })
    api.add(ANA, { text: 'Call the bank', task: { dueAt: tomorrow(9), completedAt: tomorrow(8) } })
    api.add(ANA, { text: 'Water the plants', task: { dueAt: inDays(3), completedAt: null } })
    await openSignedIn()
    await user.press(await screen.findByRole('tab', { name: 'Search' }))
    await user.type(await screen.findByLabelText('Search your memories'), 'What do I have to do tomorrow?', {
      submitEditing: true,
    })
    expect(await screen.findByText('2 things to do')).toBeOnTheScreen()
    // Not by their words: the search itself finds nothing.
    expect(await screen.findByText('No matches found')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: /Go to the dentist/ })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: /Call the bank/ })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /Water the plants/ })).toBeNull()
  })

  it('says when there is nothing, and when the search is limited', async () => {
    await openSignedIn()
    api.searchMode = 'keywords'
    await user.press(await screen.findByRole('tab', { name: 'Search' }))
    await press('Where did I put my keys?')
    expect(await heading('No matches found')).toBeOnTheScreen()
    expect(screen.getByText('Limited search')).toBeOnTheScreen()
  })

  it('can be cancelled, without losing the question', async () => {
    await openSignedIn()
    let cancelled = false
    api.before = ({ path }) => (path === '/search' ? new Promise(() => {}) : undefined)
    await user.press(await screen.findByRole('tab', { name: 'Search' }))
    await press('Where did I put my keys?')
    const signal = api.fetch.mock.calls.at(-1)?.[1]?.signal
    signal?.addEventListener('abort', () => (cancelled = true))
    await press('Cancel search')
    await waitFor(() => expect(cancelled).toBe(true))
    expect(screen.getByLabelText('Search your memories')).toHaveDisplayValue('Where did I put my keys?')
  })
})

it('deletes a memory only after asking', async () => {
  api.add(ANA, { text: 'I lent my ladder' })
  await openSignedIn()
  await press(/I lent my ladder/)
  await press('Delete memory')
  await press('Cancel')
  expect(api.memories.size).toBe(1)
  await press('Delete memory')
  await press('Delete')
  expect(await screen.findByText('Memory deleted.')).toBeOnTheScreen()
  expect(await heading('No memories yet')).toBeOnTheScreen()
  expect(api.memories.size).toBe(0)
})

it('asks to sign in again when the session ends, and continues with the draft', async () => {
  await openSignedIn()
  await press('Save a memory')
  await write('Your memory · required', 'The keys are in the drawer')
  api.endSessions()
  await press('Save memory')
  expect(await screen.findByText('Sign in again')).toBeOnTheScreen()
  expect(screen.getByLabelText('Email')).toHaveDisplayValue(ANA)
  await press('Send code')
  await write('Access code', '482163')
  await press('Continue your draft')
  await press('Save memory')
  await screen.findByText('Memory saved. You can find it now.')
  expect(api.memories.size).toBe(1)
})

it('shows nothing of the previous account to the next one', async () => {
  api.add(ANA, { text: 'A secret of Ana', task: { dueAt: inDays(-1), completedAt: null } })
  await openSignedIn()
  await screen.findAllByText('A secret of Ana')
  await signOut()
  // Even if the API is slow, what was loaded before must not appear.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  api.before = ({ path }) => (path.startsWith('/memories') ? held : undefined)
  await signIn('luis@example.com')
  await button(/Add a memory/)
  expect(screen.queryByText('A secret of Ana')).toBeNull()
  await act(async () => release())
  expect(await heading('What matters has a place')).toBeOnTheScreen()
  // The flags are the same for everyone.
  expect(await AsyncStorage.getAllKeys()).toEqual(['recuerda.flags'])
})

it('warns before signing out with a draft', async () => {
  await openSignedIn()
  await press('Save a memory')
  await write('Your memory · required', 'Half a mem')
  await press('Back')
  await press('Settings')
  await press('Sign out')
  expect(await heading('Sign out and lose your draft?')).toBeOnTheScreen()
  await press('Cancel')
  expect(await heading('Settings')).toBeOnTheScreen()
})

it('deletes the account and says goodbye', async () => {
  api.add(ANA, { text: 'I lent my ladder' })
  await openSignedIn()
  await press('Settings')
  await press('Delete my account')
  await press('Delete everything')
  expect(await heading('What matters deserves to be remembered.')).toBeOnTheScreen()
  expect(await screen.findByText('Your account and your memories were deleted.')).toBeOnTheScreen()
  expect(api.memories.size).toBe(0)
})

it('goes from the start to what it offers', async () => {
  await openSignedIn()
  // Without households nor companies, there is nothing about them.
  for (const name of ['My home', 'My company']) expect(screen.queryByRole('button', { name })).toBeNull()
  await press('Ask. Find what you saved')
  expect(await screen.findByLabelText('Search your memories')).toBeOnTheScreen()
  await user.press(await screen.findByRole('tab', { name: 'Home' }))
  await press('Pending')
  expect(await screen.findByRole('radio', { name: 'Pending' })).toBeChecked()
  await user.press(await screen.findByRole('tab', { name: 'Home' }))
  await press('Recent')
  expect(await screen.findByRole('radio', { name: 'Recent' })).toBeChecked()
  await user.press(await screen.findByRole('tab', { name: 'Settings' }))
  expect(await heading('Settings')).toBeOnTheScreen()
})

it('remembers the theme', async () => {
  await openSignedIn()
  await press('Settings')
  await user.press(await screen.findByRole('radio', { name: 'Dark' }))
  await cleanup()
  await openApp()
  await press('Settings')
  expect(await screen.findByRole('radio', { name: 'Dark' })).toBeChecked()
})

it('explains it when the memories cannot be loaded, and tries again', async () => {
  await openSignedIn()
  await cleanup()
  api.add(ANA, { text: 'I lent my ladder' })
  api.before = () => ({ status: 400, body: { error: { code: 'invalid_input', message: 'No.' } } })
  await openApp()
  expect(await screen.findByRole('alert')).toHaveTextContent(/We could not load your memories.*Your memories are safe/)
  api.before = () => {}
  await press('Try again')
  expect(await button(/I lent my ladder/)).toBeOnTheScreen()
})

describe('speaking', () => {
  const field = () => screen.findByLabelText('Your memory · required')
  const hear = (text: string, final = false) => act(async () => speech.hear(text, final))
  const startSpeaking = async () => {
    await press('Say it instead of writing')
    await waitFor(() => expect(speech.listening).toBe(true))
  }

  it('adds what is said to what was written, and saves it', async () => {
    await openSignedIn()
    await press('Save a memory')
    await write('Your memory · required', 'Ladder:')
    await startSpeaking()
    expect(await screen.findByText(/Listening…/)).toBeOnTheScreen()
    await hear('I lent')
    await hear('I lent it to Carlos')
    expect(await field()).toHaveDisplayValue('Ladder: I lent it to Carlos')
    await hear('I lent it to Carlos.', true)
    await act(async () => speech.end())
    expect(screen.queryByText(/Listening…/)).toBeNull()
    await press('Save memory')
    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    expect([...api.memories.values()].map(({ text }) => text)).toContain('Ladder: I lent it to Carlos.')
  })

  it('keeps what was heard when the person starts writing', async () => {
    await openSignedIn()
    await press('Save a memory')
    await startSpeaking()
    await hear('Buy bread')
    await write('Your memory · required', '!')
    expect(speech.listening).toBe(false)
    expect(await field()).toHaveDisplayValue('Buy bread!')
  })

  it('turns the microphone off on leaving the screen', async () => {
    await openSignedIn()
    await press('Save a memory')
    await startSpeaking()
    await press('Back')
    expect(speech.listening).toBe(false)
  })

  it('explains what to do without permission or without a sound', async () => {
    await openSignedIn()
    await press('Save a memory')
    speech.granted = false
    await press('Say it instead of writing')
    expect(await button(/Recuerda cannot use the microphone/)).toBeOnTheScreen()
    speech.granted = true
    await startSpeaking()
    await act(async () => speech.end('no-speech'))
    expect(await screen.findByText('We did not hear anything')).toBeOnTheScreen()
  })

  it('searches as soon as the question is finished', async () => {
    await openSignedIn()
    await user.press(await screen.findByLabelText('Search'))
    await press('Ask by speaking')
    await waitFor(() => expect(speech.listening).toBe(true))
    await hear('Who has my ladder?', true)
    await act(async () => speech.end())
    await waitFor(() => expect(api.callsTo('POST', /search/)).toHaveLength(1))
    expect(screen.getByLabelText('Search your memories')).toHaveDisplayValue('Who has my ladder?')
  })

  it('listens in the language that was chosen in Settings', async () => {
    await openSignedIn()
    await press('Settings')
    await user.press(await screen.findByRole('radio', { name: 'Español' }))
    await user.press(await screen.findByRole('tab', { name: 'Inicio' }))
    await press('Guardar un recuerdo')
    await press('Dilo en vez de escribirlo')
    await waitFor(() => expect(speech.listening).toBe(true))
    expect(speech.started.at(-1)?.lang).toMatch(/^es/)
  })
})
