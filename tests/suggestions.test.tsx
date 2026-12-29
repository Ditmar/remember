import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { Linking } from 'react-native'
import { contacts } from '@/contacts/editor'
import { FakeApi } from './fakeApi'
import { addressBook } from './fakeContacts'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { photoLibrary } from './fakePhotos'
import { speech } from './fakeSpeech'
import contactAnswer from './fixtures/suggestions/respuesta-contacto.json'
import unknownAnswer from './fixtures/suggestions/respuesta-tipo-desconocido.json'

const user = userEvent.setup()
const NOTE = 'número de Charly 75732654'
const logs = ['log', 'info', 'warn', 'error', 'debug'] as const
let api: FakeApi

beforeEach(async () => {
  api = new FakeApi()
  api.flags.suggestions = true
  api.suggestions = contactAnswer.suggestions
  globalThis.fetch = api.fetch as unknown as typeof fetch
  phone.reset()
  speech.reset()
  photoLibrary.reset()
  addressBook.reset()
  locale.set(['en-BO'], { uses24hourClock: false, firstWeekday: 1 })
  Object.assign(contacts, { available: true })
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
})
afterEach(() => jest.restoreAllMocks())

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const press = async (name: string | RegExp) => user.press(await button(name))
const field = (label: string) => screen.findByLabelText(label)
const write = async (label: string, text: string) => user.type(await field(label), text)
const replace = async (label: string, text: string) => {
  await user.clear(await field(label))
  await write(label, text)
}
const sentMemory = () => api.callsTo('POST', '/memories').map(({ body }) => body)
const savedTexts = () => [...api.memories.values()].map(({ text }) => text)
const atHome = () => screen.findByRole('button', { name: /What do you want to remember/ })
const card = () => screen.queryByRole('heading', { name: 'Save this contact too?' })

/** Signs in and writes a memory, without saving it. */
async function writeMemory(text = NOTE) {
  await renderRouter('./src/app')
  await press('Get started')
  await write('Email', 'ana@example.com')
  await press('Send code')
  await write('Access code', '482163')
  await atHome()
  await press('Save a memory')
  await write('Your memory · required', text)
}

async function saveMemory(text = NOTE) {
  await writeMemory(text)
  await press('Save memory')
}

const closeForm = (saved: boolean) => act(async () => addressBook.forms.at(-1)!.close(saved))

describe('the contact that a memory has', () => {
  it('is offered once the memory is saved, and opens the form only when asked, with what the card shows', async () => {
    await saveMemory()
    expect(await screen.findByRole('heading', { name: 'Save this contact too?' })).toBeOnTheScreen()
    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    expect(await screen.findByText(`“${NOTE}”`)).toBeOnTheScreen()
    expect(sentMemory()).toMatchObject([{ text: NOTE, region: 'BO' }])
    expect(await field('Name')).toHaveDisplayValue('Charly')
    expect(await field('Phone')).toHaveDisplayValue('+59175732654')
    expect(addressBook.calls).toEqual([])

    await replace('Name', 'Charly Pérez')
    await replace('Phone', '757 32654')
    await press('Save contact')
    expect(addressBook.forms).toMatchObject([
      { contact: { givenName: 'Charly Pérez', phones: [{ number: '757 32654' }] }, options: { cancelButtonTitle: 'Cancel' } },
    ])
    expect(screen.queryByText('Contact saved.')).toBeNull()

    await closeForm(true)
    expect(await screen.findByText('Contact saved.')).toBeOnTheScreen()
    expect(await atHome()).toBeOnTheScreen()
    // It changes nothing of the memory.
    expect(api.callsTo('PATCH', /./)).toHaveLength(0)
    expect([...api.memories.values()]).toMatchObject([{ text: NOTE, person: null }])
  })

  it('is dismissed with one tap, and the memory stays', async () => {
    await saveMemory()
    await press('Do not save a contact')
    expect(await atHome()).toBeOnTheScreen()
    expect(card()).toBeNull()
    expect(addressBook.calls).toEqual([])
    expect(savedTexts()).toEqual([NOTE])
    // The next one starts empty.
    await press('Save a memory')
    expect(await field('Your memory · required')).toHaveDisplayValue('')
  })

  it('can also be left with the button to go back', async () => {
    await saveMemory()
    await screen.findByRole('heading', { name: 'Save this contact too?' })
    await press('Back')
    expect(await atHome()).toBeOnTheScreen()
    expect(savedTexts()).toEqual([NOTE])
  })

  it('speaks Spanish', async () => {
    locale.set(['es-BO'], { uses24hourClock: true, firstWeekday: 2 })
    await renderRouter('./src/app')
    await press('Empezar')
    await write('Correo electrónico', 'ana@example.com')
    await press('Enviar código')
    await write('Código de acceso', '482163')
    await press('Guardar mi primer recuerdo')
    await write('Tu recuerdo · obligatorio', NOTE)
    await press('Guardar recuerdo')
    expect(await screen.findByRole('heading', { name: '¿Guardar también este contacto?' })).toBeOnTheScreen()
    await replace('Teléfono', 'no sé')
    await press('Guardar contacto')
    expect(await screen.findByText(/^Revisa el número/)).toBeOnTheScreen()
    await replace('Teléfono', '75732654')
    await press('Guardar contacto')
    expect(addressBook.forms).toMatchObject([{ options: { cancelButtonTitle: 'Cancelar' } }])
    await closeForm(false)
    expect(await screen.findByText('¿Guardaste el contacto?')).toBeOnTheScreen()
    await press('Listo')
    expect(await button(/Qué quieres recordar/)).toBeOnTheScreen()
  })

  it('has to be right before the form opens', async () => {
    await saveMemory()
    await user.clear(await field('Name'))
    await replace('Phone', '75732654x')
    await press('Save contact')
    expect(await screen.findByText('Write a name.')).toBeOnTheScreen()
    expect(await screen.findByText(/^Check the number/)).toBeOnTheScreen()
    expect(addressBook.forms).toHaveLength(0)
    await write('Name', 'Charly')
    expect(screen.queryByText('Write a name.')).toBeNull()
  })

  it('opens one form, however many times it is pressed', async () => {
    await saveMemory()
    const save = await button('Save contact')
    // Both arrive before the button is drawn again.
    await act(async () => {
      void fireEvent.press(save)
      void fireEvent.press(save)
    })
    await waitFor(() => expect(addressBook.forms).toHaveLength(1))
    expect(await button('Opening the form…')).toBeDisabled()
  })
})

describe('when the phone does not say that it was saved', () => {
  it('says so, and lets people finish or open it again', async () => {
    await saveMemory()
    await press('Save contact')
    await closeForm(false)
    expect(await screen.findByText('Did you save the contact?')).toBeOnTheScreen()
    expect(screen.queryByText('Contact saved.')).toBeNull()
    await press('Open the form again')
    expect(addressBook.forms).toHaveLength(2)
    await closeForm(false)
    await press('Done')
    expect(await atHome()).toBeOnTheScreen()
    expect(screen.queryByText('Contact saved.')).toBeNull()
    expect(savedTexts()).toEqual([NOTE])
  })

  it('explains what to do without permission', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    addressBook.status = 'denied'
    await saveMemory()
    await press('Save contact')
    await closeForm(false)
    expect(await screen.findByText('Recuerda cannot use your contacts')).toBeOnTheScreen()
    await press('Open settings')
    expect(openSettings).toHaveBeenCalledTimes(1)
    expect(addressBook.calls).not.toContain('requestPermissionsAsync')
    await press('Do not save a contact')
    expect(await atHome()).toBeOnTheScreen()
  })

  it('says so when there is nothing to open, and can try again', async () => {
    await saveMemory()
    await press('Save contact')
    await act(async () => addressBook.forms[0]!.fail())
    expect(await screen.findByRole('alert')).toHaveTextContent(/We could not open the form.*Your memory is saved/)
    await press('Save contact')
    expect(addressBook.forms).toHaveLength(2)
  })

  it('takes nobody anywhere if they left before', async () => {
    await saveMemory()
    await press('Save contact')
    await press('Do not save a contact')
    await atHome()
    await press('Save a memory')
    await closeForm(true)
    expect(await field('Your memory · required')).toBeOnTheScreen()
    expect(screen.queryByText('Contact saved.')).toBeNull()
  })
})

describe('with photos and tries again', () => {
  const addPhoto = async () => {
    photoLibrary.state.taken = 'file:///camera/1.jpg'
    await press('Add photo')
    await press('Take a photo')
    await screen.findByLabelText('Photo 1 of 1')
  }

  it('is still offered after reading the memory again for its photos', async () => {
    await writeMemory()
    await addPhoto()
    await press('Save memory')
    expect(await screen.findByRole('heading', { name: 'Save this contact too?' })).toBeOnTheScreen()
    expect(api.callsTo('GET', /^\/memories\/[^?]/).length).toBeGreaterThan(0)
  })

  it('still says that a photo was lost', async () => {
    await writeMemory()
    await addPhoto()
    photoLibrary.state.cleared.add(photoLibrary.saved('file:///camera/1.jpg'))
    await press('Save memory')
    expect(await screen.findByRole('heading', { name: 'Save this contact too?' })).toBeOnTheScreen()
    expect(await screen.findByText(/^Saved, but one photo was no longer/)).toBeOnTheScreen()
  })

  const failFirst = async () => {
    await writeMemory()
    await addPhoto()
    api.before = ({ method }) => (method === 'PUT' ? Promise.reject(new TypeError('Network request failed')) : undefined)
    await press('Save memory')
    await screen.findByRole('alert')
    api.before = () => {}
    expect(card()).toBeNull()
  }

  it('is offered once if the words are the same', async () => {
    await failFirst()
    await press('Add person')
    await write('Person', 'Carla')
    await press('Save memory')
    expect(await screen.findAllByRole('heading', { name: 'Save this contact too?' })).toHaveLength(1)
    expect(api.callsTo('PATCH', /^\/memories/).map(({ body }) => body.person)).toEqual(['Carla'])
    expect(savedTexts()).toHaveLength(1)
  })

  it('is forgotten if the words changed', async () => {
    await failFirst()
    await replace('Your memory · required', 'Charly changed his number')
    await press('Save memory')
    expect(await atHome()).toBeOnTheScreen()
    expect(card()).toBeNull()
    expect(savedTexts()).toEqual(['Charly changed his number'])
  })
})

describe('goes to the start as always', () => {
  const goesHome = async () => {
    await saveMemory()
    expect(await screen.findByText('Memory saved. You can find it now.')).toBeOnTheScreen()
    expect(await atHome()).toBeOnTheScreen()
    expect(card()).toBeNull()
    expect(savedTexts()).toEqual([NOTE])
  }

  it('with the flag off, even if a suggestion arrives, and sends no region', async () => {
    api.flags.suggestions = false
    await goesHome()
    expect(sentMemory()[0]).not.toHaveProperty('region')
  })

  it.each([
    ['an older API', undefined],
    ['an unknown action', unknownAnswer.suggestions],
    ['something that makes no sense', { actions: 'x' }],
  ])('with %s', async (_, suggestions) => {
    api.suggestions = suggestions
    await goesHome()
  })

  it('without a form to open, as on the web', async () => {
    Object.assign(contacts, { available: false })
    await goesHome()
  })
})

it('is never offered when editing', async () => {
  api.suggestions = undefined
  await saveMemory()
  await atHome()
  api.suggestions = contactAnswer.suggestions
  await press(new RegExp(NOTE))
  await press('Edit memory')
  await write('Your memory · required', ' nuevo')
  await press('Save changes')
  expect(await screen.findByText('Changes saved.')).toBeOnTheScreen()
  expect(card()).toBeNull()
  expect(api.callsTo('PATCH', /^\/memories/)[0]?.body).not.toHaveProperty('region')
})

it('keeps the suggestion nowhere on the phone, and writes it in no log', async () => {
  const spies = logs.map((name) => jest.spyOn(console, name))
  const set = jest.spyOn(AsyncStorage, 'setItem')
  await saveMemory()
  await press('Save contact')
  await act(async () => addressBook.forms[0]!.fail())
  await screen.findByRole('alert')
  // The number with its country is only in the suggestion, not in the words of the memory.
  expect(JSON.stringify(set.mock.calls)).not.toContain('+59175732654')
  expect(JSON.stringify(spies.flatMap(({ mock }) => mock.calls))).not.toMatch(/75732654|Charly/)
  expect(await AsyncStorage.getAllKeys()).not.toContainEqual(expect.stringMatching(/suggest|contact/))
})
