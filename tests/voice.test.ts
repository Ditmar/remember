import { closest, spokenLocale } from '@/voice/languages'
import { addHeard, type Ending, type Recognizer, type RecognizerEvents, Voice } from '@/voice/voice'

const memory = () => {
  const saved = new Map<string, string>()
  return {
    get: async (key: string) => saved.get(key) ?? null,
    set: async (key: string, value: string) => void saved.set(key, value),
    remove: async (key: string) => void saved.delete(key),
  }
}
const settle = async () => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve()
}

class FakeRecognizer implements Recognizer {
  available = true
  allowed = true
  offline: string[] = ['es-US']
  online: string[] = ['es-419', 'en-US']
  runs: { locale: string; offline: boolean; events: RecognizerEvents }[] = []
  stopped = 0
  cancelled = 0
  allow = async () => this.allowed
  openSettings = async () => {}
  locales = async () => ({ phone: ['es-BO', 'en-US'], offline: this.offline, online: this.online })
  start = (options: { locale: string; offline: boolean }, events: RecognizerEvents) => void this.runs.push({ ...options, events })
  stop = () => void (this.stopped += 1)
  cancel = () => void (this.cancelled += 1)
  end = (ending: Ending = null) => this.runs.at(-1)!.events.onEnd(ending)
}

const listener = () => ({ onStart: jest.fn(), onText: jest.fn(), onEnd: jest.fn() })

describe('the language that is listened to', () => {
  it('is the one of the phone, or the one chosen with the accent of the phone', () => {
    expect(spokenLocale('phone', ['es-BO', 'en-US'])).toBe('es-BO')
    expect(spokenLocale('es', ['en-GB', 'es-BO'])).toBe('es-BO')
    expect(spokenLocale('en', ['es-BO'])).toBe('en-US')
    expect(spokenLocale('phone', [])).toBe('en-US')
  })

  it('uses the closest variant, never another language', () => {
    expect(closest('es-BO', ['en-US', 'es-ES', 'es-419'])).toBe('es-419')
    expect(closest('es-BO', ['es_BO', 'es-419'])).toBe('es_BO')
    expect(closest('pt-BR', ['en-US', 'pt-PT'])).toBe('pt-PT')
    expect(closest('es-BO', ['en-US'])).toBeUndefined()
  })
})

describe('addHeard', () => {
  it('goes after what was written, with one space', () => {
    expect(addHeard('', 'hola')).toBe('hola')
    expect(addHeard('Comprar', 'pan')).toBe('Comprar pan')
    expect(addHeard('Comprar\n', 'pan')).toBe('Comprar\npan')
    expect(addHeard('Comprar', '')).toBe('Comprar')
  })
})

describe('Voice', () => {
  let phone: FakeRecognizer
  let voice: Voice
  beforeEach(() => {
    phone = new FakeRecognizer()
    voice = new Voice(phone, memory())
  })
  afterEach(() => jest.useRealTimers())

  it('listens on the phone when it knows the language', async () => {
    const heard = listener()
    voice.listen(heard)
    await settle()
    expect(phone.runs).toMatchObject([{ locale: 'es-US', offline: true }])
    phone.runs[0]!.events.onText('hola')
    phone.end()
    await settle()
    expect(heard.onText).toHaveBeenCalledWith('hola')
    expect(heard.onEnd).toHaveBeenCalledWith(null)
  })

  it('tries with a connection when the phone cannot do it alone', async () => {
    const heard = listener()
    voice.listen(heard)
    await settle()
    phone.end('refused')
    await settle()
    expect(phone.runs.map(({ locale, offline }) => ({ locale, offline }))).toEqual([
      { locale: 'es-US', offline: true },
      { locale: 'es-419', offline: false },
    ])
    expect(heard.onEnd).not.toHaveBeenCalled()
    phone.end('offline')
    await settle()
    expect(heard.onEnd).toHaveBeenCalledWith('offline')
  })

  it('asks for the exact language when the phone does not say which ones it has', async () => {
    phone.offline = []
    phone.online = []
    voice.listen(listener())
    await settle()
    expect(phone.runs).toMatchObject([{ locale: 'es-BO', offline: false }])
  })

  it('does not listen without permission', async () => {
    phone.allowed = false
    const heard = listener()
    voice.listen(heard)
    await settle()
    expect(heard.onEnd).toHaveBeenCalledWith('blocked')
    expect(phone.runs).toHaveLength(0)
  })

  it('says nothing after cancelling, and never starts if it was cancelled before', async () => {
    const heard = listener()
    voice.listen(heard).cancel()
    await settle()
    expect(phone.runs).toHaveLength(0)

    const listening = voice.listen(heard)
    await settle()
    listening.cancel()
    phone.runs[0]!.events.onText('late')
    phone.end()
    await settle()
    expect(phone.cancelled).toBe(1)
    expect(heard.onText).not.toHaveBeenCalled()
    expect(heard.onEnd).not.toHaveBeenCalled()
  })

  it('waits for the one before to end', async () => {
    voice.listen(listener())
    await settle()
    voice.listen(listener())
    await settle()
    expect(phone.runs).toHaveLength(1)
    phone.end()
    await settle()
    expect(phone.runs).toHaveLength(2)
  })

  it('finishes even if the phone never says so', async () => {
    jest.useFakeTimers()
    const heard = listener()
    const listening = voice.listen(heard)
    await settle()
    listening.stop()
    expect(phone.stopped).toBe(1)
    expect(heard.onEnd).not.toHaveBeenCalled()
    jest.advanceTimersByTime(3000)
    expect(phone.cancelled).toBe(1)
    expect(heard.onEnd).toHaveBeenCalledWith(null)
  })

  it('remembers the language that was chosen', async () => {
    const storage = memory()
    new Voice(phone, storage).setLanguage('en')
    const later = new Voice(phone, storage)
    await later.start()
    expect(later.getLanguage()).toBe('en')
  })
})
