import { createContext, type ReactNode, use } from 'react'
import type { DayMark } from '../components/MonthCalendar/MonthCalendar'
import type { DetailKind } from '../components/DetailChip/DetailChip'
import type { Status } from '../components/StatusChip/StatusChip'

/** Everything the components say on their own, in the language of the app. */
export interface SystemWords {
  back: string
  settings: string
  /** Under the name of the app. */
  tagline: string
  cancel: string
  tryAgain: string
  /** While a list loads. */
  loading: string
  navigation: { main: string; home: string; memories: string; search: string; settings: string; save: string; saveMemory: string }
  search: { label: string; placeholder: string; clear: string }
  code: { label: string; helper: (length: number) => string }
  date: {
    title: string
    previous: string
    next: string
    none: string
    confirm: string
    /** The initials of the days, from Sunday. */
    weekdays: readonly string[]
  }
  /** What the marks of a calendar mean. */
  marks: Record<DayMark, string>
  time: { title: string; hour: string; minutes: string; period: string; am: string; pm: string; confirm: string }
  reminder: {
    pending: (when: string) => string
    overdue: (when: string) => string
    done: (when: string) => string
    /** The circle that marks it as done. */
    mark: (text: string) => string
  }
  status: Record<Status, string>
  detail: Record<DetailKind, string> & {
    add: (detail: string) => string
    remove: (detail: string, value: string) => string
  }
  memory: { withPhoto: string }
  result: { best: string; savedOn: (day: string) => string }
  photo: { remove: (photo: string) => string }
}

export interface LocaleSettings {
  /** For Intl: "es-BO". */
  locale: string
  /** 2:30 PM instead of 14:30. */
  hour12: boolean
  /** 0 is Sunday and 1 is Monday. */
  firstWeekday: number
  words: SystemWords
}

export const englishWords: SystemWords = {
  back: 'Back',
  settings: 'Settings',
  tagline: 'Your smart memory',
  cancel: 'Cancel',
  tryAgain: 'Try again',
  loading: 'Loading your memories',
  navigation: {
    main: 'Main',
    home: 'Home',
    memories: 'Memories',
    search: 'Search',
    settings: 'Settings',
    save: 'New',
    saveMemory: 'Save a memory',
  },
  search: { label: 'Search your memories', placeholder: 'Ask about your memories', clear: 'Clear search' },
  code: { label: 'Access code', helper: (length) => `Type or paste the ${length} digits from your email.` },
  date: {
    title: 'Choose a date',
    previous: 'Previous month',
    next: 'Next month',
    none: 'No day chosen yet',
    confirm: 'Use this date',
    weekdays: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  },
  marks: { overdue: 'Overdue', today: 'Today', upcoming: 'Upcoming' },
  time: {
    title: 'Choose a time',
    hour: 'Hour',
    minutes: 'Minutes',
    period: 'Morning or afternoon',
    am: 'AM',
    pm: 'PM',
    confirm: 'Use this time',
  },
  reminder: {
    pending: (when) => `${when} · Pending`,
    overdue: (when) => `Overdue · ${when}`,
    done: (when) => `Done · ${when}`,
    mark: (text) => `Done: ${text}`,
  },
  status: { pending: 'Pending', overdue: 'Overdue', completed: 'Completed', scheduled: 'Scheduled' },
  detail: {
    photo: 'Photo',
    person: 'Person',
    place: 'Place',
    item: 'Item',
    add: (detail) => `Add ${detail.toLowerCase()}`,
    remove: (detail, value) => `Remove ${detail.toLowerCase()}: ${value}`,
  },
  memory: { withPhoto: 'With photo' },
  result: { best: 'Best match', savedOn: (day) => `Saved on ${day}` },
  photo: { remove: (photo) => `Remove ${photo}` },
}

const english: LocaleSettings = { locale: 'en-US', hour12: true, firstWeekday: 0, words: englishWords }

const LocaleContext = createContext<LocaleSettings>(english)

/** Without it, the components speak English, as in the United States. */
export function LocaleProvider({ value, children }: { value: LocaleSettings; children: ReactNode }) {
  return <LocaleContext value={value}>{children}</LocaleContext>
}

export const useLocale = (): LocaleSettings => use(LocaleContext)

export const useWords = (): SystemWords => use(LocaleContext).words
