import type { LocaleSettings } from '@/design-system'
import { type Dates, datesIn } from '@/domain/dates'
import { en, type Words } from './words/en'
import { es } from './words/es'

/** The languages the app is written in. Any other one sees it in English. */
export const appLanguages = ['en', 'es'] as const
export type AppLanguage = (typeof appLanguages)[number]

const words: Record<AppLanguage, Words> = { en, es }

export const wordsIn = (language: AppLanguage): Words => words[language]

/** What the phone says about its clock and its calendar. Null when it does not know. */
export interface Clock {
  uses24hourClock?: boolean | null
  /** 1 is Sunday, 2 is Monday. */
  firstWeekday?: number | null
}

/** Everything a screen needs to speak: the words, the dates, and what the components need. */
export interface Texts extends Words {
  language: AppLanguage
  dates: Dates
  locale: LocaleSettings
}

const made = new Map<string, Texts>()

/** Always the same object for the same language, so that nothing is drawn again for nothing. */
export function textsFor(language: AppLanguage, locale: string, clock: Clock): Texts {
  const hour12 = clock.uses24hourClock == null ? usesHour12(locale) : !clock.uses24hourClock
  const firstWeekday = clock.firstWeekday == null ? (language === 'en' ? 0 : 1) : (clock.firstWeekday - 1) % 7
  const key = `${language} ${locale} ${hour12} ${firstWeekday}`
  let texts = made.get(key)
  if (!texts) {
    const chosen = words[language]
    texts = {
      ...chosen,
      language,
      dates: datesIn({ locale, hour12 }, chosen.days),
      locale: { locale, hour12, firstWeekday, words: chosen.system },
    }
    made.set(key, texts)
  }
  return texts
}

function usesHour12(locale: string): boolean {
  try {
    return !new Intl.DateTimeFormat(locale, { hour: 'numeric' }).format(new Date(2000, 0, 1, 13)).includes('13')
  } catch {
    return true
  }
}
