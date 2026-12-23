/** `phone` follows the language of the phone. */
export type VoiceLanguage = 'phone' | 'en' | 'es'

/** The variants to use when a phone does not have the one of the person's country. */
const variants: Record<string, string[]> = {
  en: ['en-US', 'en-GB'],
  es: ['es-419', 'es-US', 'es-MX', 'es-ES'],
}

const plain = (locale: string) => locale.replaceAll('_', '-').toLowerCase()
const languageOf = (locale: string) => plain(locale).split('-')[0]!

/** The locale that the person speaks, such as `es-BO`, from the languages of their phone in order. */
export function spokenLocale(language: VoiceLanguage, phone: readonly string[]): string {
  if (language === 'phone') return phone[0] ?? 'en-US'
  // Someone with a phone in Spanish from Bolivia speaks that Spanish.
  return phone.find((locale) => languageOf(locale) === language) ?? (language === 'es' ? 'es-US' : 'en-US')
}

/** The closest one of a list, always in the same language. The country only changes the accent and some words. */
export function closest(wanted: string, list: readonly string[]): string | undefined {
  const same = (locale: string) => list.find((other) => plain(other) === plain(locale))
  const language = languageOf(wanted)
  return (
    same(wanted) ??
    variants[language]?.map(same).find((found) => found !== undefined) ??
    list.find((other) => languageOf(other) === language)
  )
}
