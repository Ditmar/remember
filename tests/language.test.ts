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

  it('is remembered', async () => {
    const storage = memory()
    new Language(storage, () => ['en-US']).choose('es')
    const later = new Language(storage, () => ['en-US'])
    await later.start()
    expect(later.getChoice()).toBe('es')
    expect(later.code()).toBe('es')
  })
})
