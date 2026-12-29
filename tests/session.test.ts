import { AccountApi } from '@/api/account'
import { createHttp } from '@/api/http'
import { MemoriesApi } from '@/api/memories'
import { findApiUrl } from '@/config'
import { emptyDraft } from '@/domain/draft'
import { ApiError, explain } from '@/domain/errors'
import { en } from '@/language/words/en'
import { Session } from '@/session/session'
import { Drafts } from '@/storage/drafts'
import type { Storage } from '@/storage/storage'
import { FakeApi } from './fakeApi'

const EMAIL = 'ana@example.com'
let api: FakeApi

beforeEach(() => {
  api = new FakeApi()
  globalThis.fetch = api.fetch as unknown as typeof fetch
})

function memoryStorage(): Storage & { saved: Map<string, string> } {
  const saved = new Map<string, string>()
  return {
    saved,
    get: async (key) => saved.get(key) ?? null,
    set: async (key, value) => void saved.set(key, value),
    remove: async (key) => void saved.delete(key),
  }
}

function open(secrets = memoryStorage(), device = memoryStorage()) {
  const http = createHttp({ baseUrl: 'https://api.test', timeout: 50 })
  const drafts = new Drafts(device)
  const session = new Session({ http, account: new AccountApi(http), secrets, kept: [drafts] })
  return { session, drafts, secrets, device, memories: new MemoriesApi(session.send, () => 'en') }
}

async function signIn(app = open(), email = EMAIL) {
  await app.session.start()
  await app.session.requestCode(email)
  await app.session.signIn('482163')
  return app
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('It should have failed')
    },
    (error: unknown) => error as ApiError,
  )

describe('signing in', () => {
  it('continues after closing the app', async () => {
    const { secrets, device } = await signIn()
    const { session } = open(secrets, device)
    await session.start()
    expect(session.getState()).toMatchObject({ status: 'signedIn', user: { email: EMAIL } })
  })

  it('stays out with a wrong code, and can try again', async () => {
    const { session } = open()
    await session.start()
    await session.requestCode(EMAIL)
    expect(await failure(session.signIn('000000'))).toMatchObject({ code: 'invalid_code' })
    await session.signIn('482163')
    expect(session.getState().status).toBe('signedIn')
  })

  it('starts signed out if what was saved cannot be read', async () => {
    const secrets = memoryStorage()
    secrets.saved.set('recuerda.session.v1', '{broken')
    const { session } = open(secrets)
    await session.start()
    expect(session.getState().status).toBe('signedOut')
  })
})

describe('when the token runs out', () => {
  it('renews it once for all the requests, and repeats them', async () => {
    const { memories, secrets } = await signIn()
    api.add(EMAIL, { text: 'I lent my ladder to Carlos' })
    api.access.clear()
    const pages = await Promise.all([memories.list('all', null), memories.list('pending', null), memories.search('ladder')])
    expect(pages[0].items).toHaveLength(1)
    expect(api.callsTo('POST', '/auth/sessions/refresh')).toHaveLength(1)
    expect(secrets.saved.get('recuerda.session.v1')).toContain([...api.refresh.keys()][0])
  })

  it('does not renew again for a request that comes back late', async () => {
    const { memories } = await signIn()
    api.access.clear()
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    api.before = async ({ path }) => {
      if (path === '/search' && api.callsTo('POST', '/search').length === 1) {
        await held
        return { status: 401, body: { error: { code: 'unauthenticated', message: '' } } }
      }
    }
    const late = memories.search('ladder')
    await memories.list('all', null)
    release()
    await late
    expect(api.callsTo('POST', '/auth/sessions/refresh')).toHaveLength(1)
  })

  it('ends the session if it cannot be renewed, but keeps the draft and the email', async () => {
    const { session, memories, drafts, secrets, device } = await signIn()
    drafts.set('new', { ...emptyDraft('1'), text: 'Half a mem' })
    api.endSessions()
    expect(await failure(memories.list('all', null))).toMatchObject({ code: 'unauthenticated' })
    expect(session.getState()).toMatchObject({ status: 'signedOut', expired: true, email: EMAIL })
    expect(secrets.saved.size).toBe(0)

    const again = await signIn(open(secrets, device))
    expect(again.drafts.get('new')?.text).toBe('Half a mem')
  })

  it.each([
    ['there is no connection', () => ({ online: false })],
    ['the API fails', () => ({ before: () => ({ status: 503 }) })],
  ])('keeps the session if %s', async (_, trouble) => {
    const { session, memories } = await signIn()
    api.access.clear()
    Object.assign(api, trouble())
    await failure(memories.list('all', null))
    expect(session.getState().status).toBe('signedIn')
  })

  it('ends the session if the new token does not work either, without going round in circles', async () => {
    const { session, memories } = await signIn()
    api.before = ({ path }) =>
      path.startsWith('/memories') ? { status: 401, body: { error: { code: 'unauthenticated', message: '' } } } : undefined
    await failure(memories.list('all', null))
    expect(api.callsTo('GET', /^\/memories/)).toHaveLength(2)
    expect(session.getState().status).toBe('signedOut')
  })
})

describe('signing out', () => {
  it('leaves nothing on the device, and closes the session in the API', async () => {
    const { session, drafts, secrets, device } = await signIn()
    drafts.set('new', { ...emptyDraft('1'), text: 'A secret' })
    await session.signOut()
    expect(session.getState()).toEqual({ status: 'signedOut', email: '', expired: false, code: null })
    expect([secrets.saved.size, device.saved.size]).toEqual([0, 0])
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(api.access.size).toBe(0)
  })

  it('works without a connection', async () => {
    const { session, secrets } = await signIn()
    api.online = false
    await session.signOut()
    expect(session.getState().status).toBe('signedOut')
    expect(secrets.saved.size).toBe(0)
  })

  it('closes the session in the API even if the token had run out', async () => {
    const { session } = await signIn()
    api.access.clear()
    await session.signOut()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(api.access.size).toBe(0)
  })

  it('discards the answers that were on their way', async () => {
    const { session, memories } = await signIn()
    api.add(EMAIL, { text: 'A secret' })
    api.before = () => new Promise((resolve) => setTimeout(resolve, 20))
    const late = failure(memories.list('all', null))
    await session.signOut()
    expect(await late).not.toBeInstanceOf(ApiError)
  })

  it('never gives the draft of one account to another', async () => {
    const { session, memories, drafts, secrets, device } = await signIn()
    drafts.set('new', { ...emptyDraft('1'), text: 'A secret' })
    api.endSessions()
    await failure(memories.list('all', null))
    expect(session.getState().status).toBe('signedOut')
    const other = await signIn(open(secrets, device), 'luis@example.com')
    expect(other.drafts.get('new')).toBeUndefined()
    expect(device.saved.size).toBe(0)
  })
})

describe('saving', () => {
  const content = { text: 'I lent my ladder', person: null, place: null, item: null, task: null, checklist: [] }

  it('can be tried again without repeating the memory, and with the latest text', async () => {
    const { memories } = await signIn()
    api.loseNextAnswer = true
    expect(await failure(memories.create('one', content))).toMatchObject({ code: 'offline' })
    const { saved } = await memories.create('one', { ...content, text: 'I lent my ladder to Carlos' })
    expect(saved.text).toBe('I lent my ladder to Carlos')
    expect([...api.memories.values()].map((memory) => memory.text)).toEqual(['I lent my ladder to Carlos'])
  })
})

describe('the errors', () => {
  const ask = async (answer: () => unknown, signal?: AbortSignal) => {
    api.before = answer as typeof api.before
    const http = createHttp({ baseUrl: 'https://api.test', timeout: 30 })
    return failure(http({ method: 'GET', path: '/x', signal, parse: () => {} }))
  }

  it('keeps the code, the message and the fields of the API', async () => {
    const error = await ask(() => ({
      status: 422,
      body: { error: { code: 'past_date', message: 'Choose a future date.', fields: { 'task.dueAt': 'Choose a future date.' } } },
    }))
    expect(error).toMatchObject({ code: 'past_date', status: 422, fields: { 'task.dueAt': 'Choose a future date.' } })
  })

  it('tells apart no connection, too slow and a page that is not from the API', async () => {
    expect(await ask(() => Promise.reject(new TypeError('Network')))).toMatchObject({ code: 'offline', status: 0 })
    expect(await ask(() => new Promise(() => {}))).toMatchObject({ code: 'timeout', status: 0 })
    expect(await ask(() => ({ status: 502, body: '<html>' }))).toMatchObject({ code: 'unexpected', status: 502 })
  })

  it('is not an error of the API when the person cancels', async () => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(), 5)
    expect(await ask(() => new Promise(() => {}), controller.signal)).not.toBeInstanceOf(ApiError)
  })

  it('refuses an answer without the right shape', async () => {
    const { memories } = await signIn()
    api.before = () => ({ status: 200, body: { items: [{ id: 1 }], next: null, total: 1 } })
    expect(await failure(memories.list('all', null))).toMatchObject({ code: 'unexpected' })
  })

  it('never shows technical details', () => {
    expect(explain(new ApiError('internal_error', 'x', 500), en.errors)).toMatch(/on our side/)
    expect(explain(new TypeError('undefined is not a function'), en.errors)).toBe('Something went wrong. Try again.')
  })
})

describe('the address of the API', () => {
  const find = (configured?: string, development = false, servedBy?: string) =>
    findApiUrl({ configured, development, servedBy })

  it('is the computer that serves the app while developing', () => {
    expect(find(undefined, true, '192.168.1.20:8081')).toBe('http://192.168.1.20:3333')
    expect(find('', true)).toBe('http://localhost:3333')
  })

  it('has to be set, and safe, to publish the app', () => {
    expect(find('https://api.example.com/')).toBe('https://api.example.com')
    expect(() => find(undefined)).toThrow('EXPO_PUBLIC_API_URL')
    expect(() => find('http://api.example.com')).toThrow('https')
  })
})
