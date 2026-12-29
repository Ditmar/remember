import AsyncStorage from '@react-native-async-storage/async-storage'
import { screen, userEvent } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { addDays, atTime, endOfDay } from '@/domain/dates'
import { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import confirmation from './fixtures/checklists/peticion-confirmar-lista.json'
import confirmed from './fixtures/checklists/respuesta-lista-confirmada.json'
import listAnswer from './fixtures/suggestions/respuesta-lista.json'

/*
 * `npm run test:zones` runs this file in several time zones, one of them
 * America/La_Paz, the one of the example of the contract.
 */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
/** Monday, December 28, 2026, at ten in the morning on the phone. */
const TODAY = new Date(2026, 11, 28, 10)
const TOMORROW = addDays(TODAY, 1)
const user = userEvent.setup()
let api: FakeApi

beforeEach(async () => {
  jest.useFakeTimers({ now: TODAY })
  api = new FakeApi()
  api.clock = TODAY.getTime()
  api.flags.suggestions = true
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  locale.set(['en-US'], { uses24hourClock: false, firstWeekday: 1 })
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})
afterEach(() => jest.useRealTimers())

const press = async (name: string | RegExp) => user.press(await screen.findByRole('button', { name }))
const write = async (label: string, text: string) => user.type(await screen.findByLabelText(label), text)

const suggesting = (...items: string[]) => ({
  intent: 'CREATE_CHECKLIST',
  score: null,
  entities: [],
  actions: [
    {
      id: 'the-list',
      type: 'CREATE_CHECKLIST',
      requiresConfirmation: true,
      data: { items: items.map((text, index) => ({ id: `00000000-0000-5000-8000-00000000000${index}`, text })) },
    },
  ],
})

async function saveInEnglish(text: string) {
  await renderRouter('./src/app')
  await press('Get started')
  await write('Email', 'ana@example.com')
  await press('Send code')
  await write('Access code', '482163')
  await press('Save my first memory')
  await write('Your memory · required', text)
  await press('Save memory')
  await screen.findByRole('heading', { name: 'Make a list too?' })
}
const confirmedBody = () => api.callsTo('PATCH', /^\/memories\//)[0]?.body

describe(`the list of a memory, in ${zone}`, () => {
  it('is for tomorrow, December 29, without making up a time, as in the contract', async () => {
    api.suggestions = listAnswer.suggestions
    locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 1 })
    await renderRouter('./src/app')
    await press('Empezar')
    await write('Correo electrónico', 'ana@example.com')
    await press('Enviar código')
    await write('Código de acceso', '482163')
    await press('Guardar mi primer recuerdo')
    await write('Tu recuerdo · obligatorio', listAnswer.text)
    await press('Guardar recuerdo')

    await screen.findByRole('heading', { name: '¿Hacer también una lista?' })
    const shown = confirmation.checklist.map((_, index) => screen.getByLabelText(`Ítem ${index + 1}`).props.value)
    expect(shown).toEqual(['leche', 'huevos', 'dos kilos de azúcar'])
    expect(screen.queryByLabelText('Ítem 4')).toBeNull()
    expect(screen.getByText(/^Martes, 29.* dic.* 2026$/)).toBeOnTheScreen()
    expect(screen.getByText(/^Sin hora, recibirás el recordatorio ese día a las 0?9:00/)).toBeOnTheScreen()
    // The one that was offered while writing is no longer there.
    expect(screen.queryByText(/^Agregar la fecha/)).toBeNull()
    expect(confirmedBody()).toBeUndefined()

    await press('Guardar lista')
    await screen.findByText('Lista guardada.')
    const [memory] = [...api.memories.values()]
    const dueAt = zone === 'America/La_Paz' ? confirmation.task.dueAt : endOfDay(TOMORROW).toISOString()
    expect(confirmedBody()).toEqual({ ...confirmation, task: { dueAt, hasTime: false }, updatedAt: memory!.createdAt })
    expect(memory).toMatchObject({ checklist: confirmed.checklist, task: { dueAt, hasTime: false, completedAt: null } })
    // One reminder, at nine.
    expect([...phone.scheduled.values()].map(({ at }) => at)).toEqual([atTime(TOMORROW, 9, 0).getTime()])
  })

  it('is the same in English', async () => {
    api.suggestions = suggesting('milk', 'eggs', 'two kilos of sugar')
    await saveInEnglish('Tomorrow I have to buy milk, eggs and two kilos of sugar')
    expect(screen.getByText('Tuesday, Dec 29, 2026')).toBeOnTheScreen()
    expect(screen.getByText(/that day at 9:00 AM/)).toBeOnTheScreen()
    await press('Save list')
    await screen.findByText('List saved.')
    expect(confirmedBody()?.task).toEqual({ dueAt: endOfDay(TOMORROW).toISOString(), hasTime: false })
  })

  it('keeps the time that was written', async () => {
    api.suggestions = suggesting('stamps', 'envelopes')
    await saveInEnglish('Buy stamps and envelopes tomorrow at 10 am')
    expect(screen.getByText('10:00 AM')).toBeOnTheScreen()
    await press('Save list')
    await screen.findByText('List saved.')
    expect(confirmedBody()?.task).toEqual({ dueAt: atTime(TOMORROW, 10, 0).toISOString() })
  })

  it('has no date if none was written, and says that nothing will warn', async () => {
    api.suggestions = suggesting('milk', 'eggs')
    await saveInEnglish('Buy milk and eggs')
    expect(screen.getByText('Without a date, you will not get a reminder.')).toBeOnTheScreen()
    await press('Save list')
    await screen.findByText('List saved.')
    expect(confirmedBody()?.task).toEqual({ dueAt: null })
    expect(phone.scheduled.size).toBe(0)
  })

  it('for today, says that the reminder has passed', async () => {
    api.suggestions = suggesting('milk', 'eggs')
    await saveInEnglish('Buy milk and eggs today')
    expect(screen.getByText(/^You will not get a reminder: without a time they come at 9:00 AM/)).toBeOnTheScreen()
    await press('Save list')
    await screen.findByText('List saved.')
    expect(confirmedBody()?.task).toEqual({ dueAt: endOfDay(TODAY).toISOString(), hasTime: false })
    expect(phone.scheduled.size).toBe(0)
  })
})
