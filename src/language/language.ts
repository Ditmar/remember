import type { Storage } from '@/storage/storage'
import { type AppLanguage, appLanguages, type Clock, type Texts, textsFor } from './texts'

/** `phone` follows the language of the phone. */
export type LanguageChoice = 'phone' | 'en' | 'es'

const KEY = 'recuerda.language'

/** `es` from `es-BO` or `es_BO`. */
export const languageOf = (locale: string) => locale.replaceAll('_', '-').toLowerCase().split('-')[0]!

/** The app itself in that language, or in English. */
export const appLanguageOf = (code: string): AppLanguage => appLanguages.find((language) => language === code) ?? 'en'

/**
 * The language people use. The app is shown in it, each memory is saved with
 * it, so that search reads it in that language, and the microphone listens in it.
 */
export class Language {
  private choice: LanguageChoice = 'phone'
  private readonly subscribers = new Set<() => void>()

  constructor(
    private readonly storage: Storage,
    /** The languages of the phone, the preferred one first: `es-BO`. */
    private readonly phone: () => readonly string[],
    /** How the phone writes the time and starts the week. */
    private readonly clock: () => Clock = () => ({}),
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

  /** The language of the app: the one people use, if the app has it. */
  appLanguage = (): AppLanguage => appLanguageOf(this.code())

  /** For dates and numbers: the one of the phone, if it is in the same language. `es-BO`, `en-US`. */
  locale = (): string => {
    const language = this.appLanguage()
    const phone = this.phone().map((locale) => locale.replaceAll('_', '-'))
    return phone.find((locale) => languageOf(locale) === language) ?? (language === 'en' ? 'en-US' : language)
  }

  /** What the screens say. It changes only when the language changes. */
  texts = (): Texts => textsFor(this.appLanguage(), this.locale(), this.clock())

  private change(choice: LanguageChoice): void {
    this.choice = choice
    for (const subscriber of this.subscribers) subscriber()
  }
}
