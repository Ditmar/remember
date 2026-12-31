import AsyncStorage from '@react-native-async-storage/async-storage'
import { screen, userEvent } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { en } from '@/language/words/en'
import { FakeApi } from './fakeApi'
import { fileLibrary } from './fakeDocuments'
import { locale } from './fakeLocale'
import { phone } from './fakePhone'
import { photoLibrary } from './fakePhotos'
import { speech } from './fakeSpeech'

/** A Monday, at ten in the morning. */
export const TODAY = new Date(2026, 11, 28, 10)
export const ANA = 'ana@example.com'
export const BEA = 'bea@example.com'
export const CARLOS = 'carlos@example.com'

export const user = userEvent.setup()
export const button = (name: string | RegExp) => screen.findByRole('button', { name })
export const press = async (name: string | RegExp) => user.press((await screen.findAllByRole('button', { name })).at(-1)!)
export const choose = async (name: string | RegExp) => user.press((await screen.findAllByRole('radio', { name })).at(-1)!)
export const write = async (label: string, text: string) => user.type((await screen.findAllByLabelText(label)).at(-1)!, text)

/** A phone from which nobody has signed in, and an API with those features on. */
export async function newPhone(flags: Record<string, boolean>): Promise<FakeApi> {
  jest.useFakeTimers({ now: TODAY })
  const api = new FakeApi()
  Object.assign(api.flags, flags)
  globalThis.fetch = api.fetch as unknown as typeof fetch
  for (const fake of [phone, speech, photoLibrary, fileLibrary, locale]) fake.reset()
  await AsyncStorage.clear()
  await SecureStore.deleteItemAsync('recuerda.session.v1')
  return api
}

export async function signIn(email: string, words = en) {
  await press(words.welcome.start)
  await write(words.signIn.email, email)
  await press(words.signIn.send)
  await write(words.system.code.label, '482163')
  await button(new RegExp(words.home.write.replace('?', '\\?')))
}

export async function open(email = ANA, words = en) {
  await renderRouter('./src/app')
  await signIn(email, words)
}
