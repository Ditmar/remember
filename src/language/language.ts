import type { Storage } from '@/storage/storage'

/** `phone` follows the language of the phone. */
export type LanguageChoice = 'phone' | 'en' | 'es'

const KEY = 'recuerda.language'

/** `es` from `es-BO` or `es_BO`. */
export const languageOf = (locale: string) => locale.replaceAll('_', '-').toLowerCase().split('-')[0]!

/**
 * The language people write and speak in. Each memory is saved with it, so that
 * search reads it in that language, and the microphone listens in it.
 */
export class Language {
  private choice: LanguageChoice = 'phone'
  private readonly subscribers = new Set<() => void>()

  constructor(
    private readonly storage: Storage,
    /** The languages of the phone, the preferred one first: `es-BO`. */
    private readonly phone: () => readonly string[],
  ) {}

  getChoice = (): LanguageChoice => this.choice

  subscribe = (subscriber: () => void): (() => void) => {
    this.subscribers.add(subscriber)
    return () => this.subscribers.delete(subscriber)
  }

  async start(): Promise<void> {
    const saved = await this.storage.get(KEY).catch(() => null)
    if (saved === 'en' || saved === 'es') this.change(saved)
  }

  choose = (choice: LanguageChoice): void => {
    this.change(choice)
    this.storage.set(KEY, choice).catch(() => {})
  }

  /** What is written now: `es`, `en`, or whatever language the phone has. */
  code = (): string => (this.choice === 'phone' ? languageOf(this.phone()[0] ?? 'en') : this.choice)

  private change(choice: LanguageChoice): void {
    this.choice = choice
    for (const subscriber of this.subscribers) subscriber()
  }
}
