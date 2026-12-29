import { Platform } from 'react-native'
import { contacts } from '@/contacts/editor'
import { contacts as onTheWeb } from '@/contacts/editor.web'
import { addressBook } from './fakeContacts'

beforeEach(() => addressBook.reset())
afterEach(() => jest.restoreAllMocks())

const charly = { name: 'Charly Pérez', phone: '+591 757 32654' }
async function closeForm(saved: boolean) {
  const result = contacts.create(charly, { cancel: 'Cancelar' })
  addressBook.forms[0]!.close(saved)
  return result
}

it('opens the form with exactly what it is given, and asks for no permission', async () => {
  expect(await closeForm(true)).toBe('saved')
  expect(addressBook.forms).toMatchObject([
    {
      contact: { givenName: 'Charly Pérez', phones: [{ label: 'mobile', number: '+591 757 32654' }] },
      options: { cancelButtonTitle: 'Cancelar' },
    },
  ])
  expect(addressBook.calls).toEqual(['presentCreateForm'])
})

it('does not say that it was saved if the phone does not', async () => {
  expect(await closeForm(false)).toBe('unconfirmed')
  expect(addressBook.calls).not.toContain('requestPermissionsAsync')
})

it('knows when an iPhone does not let it', async () => {
  addressBook.status = 'denied'
  expect(await closeForm(false)).toBe('blocked')
})

it('never blames the permission on Android, which needs none', async () => {
  jest.replaceProperty(Platform, 'OS', 'android')
  addressBook.status = 'denied'
  expect(await closeForm(false)).toBe('unconfirmed')
  expect(addressBook.calls).toEqual(['presentCreateForm'])
})

it('fails if the phone has nothing to open', async () => {
  const result = contacts.create(charly, { cancel: 'Cancel' })
  addressBook.forms[0]!.fail()
  await expect(result).rejects.toThrow()
})

it.each([
  ['a development app from before the library', undefined],
  ['one with an older version of it', { Contact: class {} }],
])('is not available in %s, and does not stop the app', (_, module) => {
  const { modules } = globalThis.expo as unknown as { modules: Record<string, unknown> }
  const current = modules.ExpoContactsNext
  modules.ExpoContactsNext = module
  try {
    jest.isolateModules(() => {
      const isolated = jest.requireActual<typeof import('@/contacts/editor')>('@/contacts/editor')
      expect(isolated.contacts.available).toBe(false)
    })
  } finally {
    modules.ExpoContactsNext = current
  }
})

it('is available on a phone, and not on the web', () => {
  expect(contacts.available).toBe(true)
  expect(onTheWeb.available).toBe(false)
})
