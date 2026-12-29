import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, screen, userEvent } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { addDays, atTime, endOfDay } from '@/domain/dates'
import { FakeApi } from './fakeApi'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'

/* `npm run test:zones` runs this file in several time zones, one of them America/La_Paz. */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
/** Monday, December 28, 2026, at eight in the evening on the phone. */
const SAVED = new Date(2026, 11, 28, 20)
/** The next morning. */
const ASKED = new Date(2026, 11, 29, 10)
const DOCTOR = 'pasado mañana tengo que ir al doctor'
const ANA = 'ana@example.com'
const allDay = (day: Date) => ({ at: endOfDay(day).toISOString(), hasTime: false })
const user = userEvent.setup()
let api: FakeApi

beforeEach(async () => {
  jest.useFakeTimers({ now: SAVED })
  api = new FakeApi()
  api.clock = SAVED.getTime()
  api.flags.mentionedDates = true
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 2 })
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})
afterEach(() => jest.useRealTimers())

const press = async (name: string | RegExp) => user.press(await screen.findByRole('button', { name }))
const write = async (label: string, text: string) => user.type(await screen.findByLabelText(label), text)

async function signIn() {
  await renderRouter('./src/app')
  await press('Empezar')
  await write('Correo electrónico', ANA)
  await press('Enviar código')
  await write('Código de acceso', '482163')
  await screen.findByRole('tab', { name: 'Buscar' })
}
async function ask(question: string) {
  await user.press(await screen.findByRole('tab', { name: 'Buscar' }))
  const field = await screen.findByLabelText('Buscar en tus recuerdos')
  await user.clear(field)
  await user.type(field, question, { submitEditing: true })
}
const later = (date: Date) => act(async () => jest.setSystemTime(date))
const searched = () => api.callsTo('POST', '/search').map(({ body }) => body.query)

describe(`asking about a day, in ${zone}`, () => {
  it('finds what was saved the day before for "the day after tomorrow", without searching', async () => {
    // From another day: its "tomorrow" has passed.
    api.add(ANA, { text: 'mañana tengo que pagar la luz', mentionedDate: allDay(addDays(SAVED, -7)) })
    await signIn()
    await press(/^¿Qué quieres recordar/)
    await write('Tu recuerdo · obligatorio', DOCTOR)
    // The date is still offered, and nobody touches it.
    await act(async () => jest.advanceTimersByTime(500))
    expect(screen.getByRole('button', { name: /^Escribiste “pasado mañana”/ })).toBeOnTheScreen()
    await press('Guardar recuerdo')
    await screen.findByText(/^Recuerdo guardado/)
    expect(api.callsTo('POST', '/memories')[0]?.body).toMatchObject({ task: null, mentionedDate: allDay(addDays(SAVED, 2)) })
    expect(phone.scheduled.size).toBe(0)

    await later(ASKED)
    await ask('¿qué tengo que hacer mañana?')
    expect(await screen.findByRole('heading', { name: /^Mañana, mié/ })).toBeOnTheScreen()
    expect(screen.getByText('1 recuerdo')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: new RegExp(`^${DOCTOR}\\. Mañana, mié.* · Guardado el`) })).toBeOnTheScreen()
    expect(screen.queryByText(/pagar la luz/)).toBeNull()
    // It is not something to check off.
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(searched()).toEqual([])
  })

  it('says when there is nothing, and searches when the question says more', async () => {
    api.add(ANA, { text: 'El doctor Rojas atiende por la tarde' })
    api.add(ANA, { text: DOCTOR, mentionedDate: allDay(addDays(ASKED, 1)) })
    await signIn()
    await later(ASKED)
    await ask('¿tengo algo el viernes?')
    expect(await screen.findByRole('heading', { name: 'No tienes nada para ese día' })).toBeOnTheScreen()
    expect(searched()).toEqual([])

    await ask('¿maniana tengo doctor?')
    expect(await screen.findByText('2 recuerdos relacionados')).toBeOnTheScreen()
    expect(screen.getByRole('heading', { name: /^Mañana, mié/ })).toBeOnTheScreen()
    expect(searched()).toEqual(['¿tengo doctor?'])
  })

  it('has to-dos and other memories of a week together, once each and by time', async () => {
    const wednesday = atTime(addDays(ASKED, 1), 15, 0)
    api.add(ANA, { text: 'Todo el día', mentionedDate: allDay(wednesday) })
    api.add(ANA, { text: 'Dentista mañana', task: { dueAt: wednesday.toISOString(), completedAt: null }, mentionedDate: allDay(wednesday) })
    api.add(ANA, { text: 'Fui al cine', mentionedDate: allDay(addDays(ASKED, -1)) })
    api.add(ANA, { text: 'La otra semana', mentionedDate: allDay(addDays(ASKED, 6)) })
    api.add(ANA, { text: 'Sin fecha', task: { dueAt: null, completedAt: null } })
    await signIn()
    await later(ASKED)
    await ask('¿qué tengo esta semana?')
    expect(await screen.findByText('3 recuerdos')).toBeOnTheScreen()
    expect(screen.getByRole('heading', { name: /^28.* – 3/ })).toBeOnTheScreen()
    const cards = screen.getAllByRole('button', { name: /^(Todo el día|Dentista mañana|Fui al cine|La otra semana|Sin fecha)\./ })
    expect(cards.map((card) => String(card.props['aria-label'] ?? card.props.accessibilityLabel).split('.')[0])).toEqual(['Fui al cine', 'Dentista mañana', 'Todo el día'])
    // Only the to-do can be checked off.
    await user.press(screen.getByRole('checkbox', { name: 'Hecho: Dentista mañana' }))
    expect(api.callsTo('POST', /\/complete$/)).toHaveLength(1)
  })

  it('says the real day of what it finds', async () => {
    api.add(ANA, { text: DOCTOR, mentionedDate: allDay(addDays(ASKED, 1)) })
    await signIn()
    await later(ASKED)
    await ask('¿cuándo tengo que ir al doctor?')
    expect(await screen.findByText(/^Miércoles, 30.* dic/)).toBeOnTheScreen()
    expect(searched()).toEqual(['¿cuándo tengo que ir al doctor?'])
  })

  it('can be tried again if the days do not arrive', async () => {
    await signIn()
    api.before = ({ path }) => (path.includes('dateFrom') ? { status: 500, body: {} } : undefined)
    await ask('¿qué tengo mañana?')
    await act(async () => jest.advanceTimersByTime(2000))
    expect(await screen.findByText('No pudimos ver lo que tienes ese día')).toBeOnTheScreen()
    api.before = () => {}
    await press(/ntentar|eintentar/)
    expect(await screen.findByText('No tienes nada para ese día')).toBeOnTheScreen()
  })

  it.each([
    ['with the flag off', () => void (api.flags.mentionedDates = false)],
    ['with an older API', () => {
      delete api.flags.mentionedDates
      api.knowsDates = false
    }],
  ])('%s, saves without it, and both the to-dos of the day and the whole question are searched', async (_, prepare) => {
    prepare()
    const tomorrow = atTime(addDays(SAVED, 1), 15, 0).toISOString()
    api.add(ANA, { text: 'Dentista', task: { dueAt: tomorrow, completedAt: null } })
    await signIn()
    await press(/^¿Qué quieres recordar/)
    await write('Tu recuerdo · obligatorio', DOCTOR)
    await press('Guardar recuerdo')
    await screen.findByText(/^Recuerdo guardado/)
    expect(api.callsTo('POST', '/memories')[0]?.body).not.toHaveProperty('mentionedDate')
    await ask('¿qué tengo que hacer mañana?')
    expect(await screen.findByText('1 cosa por hacer')).toBeOnTheScreen()
    expect(searched()).toEqual(['¿qué tengo que hacer mañana?'])
  })

  it('counts "tomorrow" from when a draft was written, not from when it was sent', async () => {
    await signIn()
    await press(/^¿Qué quieres recordar/)
    await write('Tu recuerdo · obligatorio', DOCTOR)
    api.online = false
    await press('Guardar recuerdo')
    await screen.findByText(/^No se guardó|^No pudimos/)
    api.online = true
    await later(ASKED)
    await press('Guardar recuerdo')
    await screen.findByText(/^Recuerdo guardado/)
    expect(api.callsTo('POST', '/memories').at(-1)?.body.mentionedDate).toEqual(allDay(addDays(SAVED, 2)))
  })
})
