import { Language } from '@/language/language'

const memory = () => {
  const saved = new Map<string, string>()
  return {
    get: async (key: string) => saved.get(key) ?? null,
    set: async (key: string, value: string) => void saved.set(key, value),
    remove: async (key: string) => void saved.delete(key),
  }
}

describe('the language people write in', () => {
  it('is the one of the phone until another one is chosen', () => {
    const language = new Language(memory(), () => ['es-BO', 'en-US'])
    expect(language.code()).toBe('es')
    language.choose('en')
    expect(language.code()).toBe('en')
  })

  it('can be any language of the phone, and English when the phone says none', () => {
    expect(new Language(memory(), () => ['pt_BR']).code()).toBe('pt')
    expect(new Language(memory(), () => []).code()).toBe('en')
  })

  it('shows the app in it if the app has it, and in English if not', () => {
    const spanish = new Language(memory(), () => ['es_BO', 'en-US'])
    expect([spanish.appLanguage(), spanish.locale(), spanish.texts().welcome.start]).toEqual(['es', 'es-BO', 'Empezar'])
    spanish.choose('en')
    expect([spanish.appLanguage(), spanish.locale(), spanish.texts().welcome.start]).toEqual(['en', 'en-US', 'Get started'])
    const portuguese = new Language(memory(), () => ['pt-BR'])
    expect([portuguese.code(), portuguese.appLanguage(), portuguese.locale()]).toEqual(['pt', 'en', 'en-US'])
  })

  it('writes the time and starts the week as the phone does', () => {
    const phone = (clock: { uses24hourClock?: boolean | null; firstWeekday?: number | null }) =>
      new Language(memory(), () => ['es-BO'], () => clock).texts().locale
    expect(phone({ uses24hourClock: true, firstWeekday: 2 })).toMatchObject({ hour12: false, firstWeekday: 1 })
    expect(phone({ uses24hourClock: false, firstWeekday: 1 })).toMatchObject({ hour12: true, firstWeekday: 0 })
    // Without knowing, as is usual in that language.
    expect(phone({})).toMatchObject({ locale: 'es-BO', firstWeekday: 1 })
  })

  it('gives the same texts while nothing changes, so that screens are not drawn again', () => {
    const language = new Language(memory(), () => ['es-BO'])
    expect(language.texts()).toBe(language.texts())
  })

  it('is remembered', async () => {
    const storage = memory()
    new Language(storage, () => ['en-US']).choose('es')
    const later = new Language(storage, () => ['en-US'])
    await later.start()
    expect(later.getChoice()).toBe('es')
    expect(later.code()).toBe('es')
  })
})
