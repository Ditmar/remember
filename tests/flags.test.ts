import { createHttp } from '@/api/http'
import { Flags } from '@/flags/flags'
import { FakeApi } from './fakeApi'

let api: FakeApi
beforeEach(() => {
  api = new FakeApi()
  globalThis.fetch = api.fetch as unknown as typeof fetch
})

function open(saved = new Map<string, string>()) {
  const storage = {
    get: async (key: string) => saved.get(key) ?? null,
    set: async (key: string, value: string) => void saved.set(key, value),
    remove: async (key: string) => void saved.delete(key),
  }
  return { saved, flags: new Flags(createHttp({ baseUrl: 'https://api.test', timeout: 30 }), storage) }
}

it('follows the API, and tells whoever is listening', async () => {
  const { flags } = open()
  const listener = jest.fn()
  flags.subscribe(listener)
  expect(flags.isOn('emailVerification')).toBe(true)
  api.flags.emailVerification = false
  await flags.refresh()
  expect(flags.isOn('emailVerification')).toBe(false)
  expect(listener).toHaveBeenCalled()
})

it('makes no suggestions until the API says so', async () => {
  const { flags } = open()
  await flags.refresh()
  expect(flags.isOn('suggestions')).toBe(false)
  api.flags.suggestions = true
  await flags.refresh()
  expect(flags.isOn('suggestions')).toBe(true)
})

it('remembers the last answer for when there is no connection', async () => {
  const first = open()
  api.flags.emailVerification = false
  await first.flags.refresh()
  api.online = false
  const later = open(first.saved)
  await later.flags.start()
  await later.flags.refresh()
  expect(later.flags.isOn('emailVerification')).toBe(false)
})

it.each([
  ['an older API', { status: 404, body: { error: { code: 'not_found', message: '' } } }],
  ['flags it does not know, or that make no sense', { status: 200, body: { flags: { other: false, emailVerification: 'no' } } }],
  ['an answer with another shape', { status: 200, body: [] }],
])('uses the safe values with %s', async (_, answer) => {
  const { flags } = open(new Map([['recuerda.flags', '{broken']]))
  api.before = () => answer
  await flags.start()
  await flags.refresh()
  expect(flags.isOn('emailVerification')).toBe(true)
})

it('asks once when several need it at the same time', async () => {
  const { flags } = open()
  await Promise.all([flags.refresh(), flags.refresh()])
  expect(api.callsTo('GET', '/flags')).toHaveLength(1)
})
