import type { Calendar, Locale } from 'expo-localization'

/** The language and the clock of the phone, in place of `expo-localization`. */
class FakeLocale {
  languages: string[] = []
  uses24hourClock = false
  /** 1 is Sunday. */
  firstWeekday = 1
  timeZone = 'America/La_Paz'

  constructor() {
    this.reset()
  }

  /** A phone from the United States. */
  reset(): void {
    this.timeZone = 'America/La_Paz'
    this.set(['en-US'], { uses24hourClock: false, firstWeekday: 1 })
  }

  set(languages: string[], clock: { uses24hourClock: boolean; firstWeekday: number }): void {
    Object.assign(this, { languages }, clock)
  }

  readonly module = {
    getLocales: () =>
      this.languages.map((languageTag) => ({ languageTag, languageCode: languageTag.split('-')[0], regionCode: languageTag.split('-')[1] ?? null }) as Locale),
    getCalendars: () => [
      { uses24hourClock: this.uses24hourClock, firstWeekday: this.firstWeekday, timeZone: this.timeZone } as unknown as Calendar,
    ],
  }
}

export const locale = new FakeLocale()
