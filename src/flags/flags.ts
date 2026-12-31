import type { Http } from '@/api/http'
import { isRecord, record } from '@/api/parse'
import type { Storage } from '@/storage/storage'

/**
 * Every feature that the API can turn on and off in the published app. The value
 * is the one used until the API has answered for the first time: choose the safe
 * one. To add a flag, write it here and in `src/domain/flags.ts` of the API.
 */
const defaults = {
  /** Signing in needs a code sent by email. */
  emailVerification: true,
  /** Photos can be added to memories. Off until the API says it can keep them. */
  photos: false,
  /** The date that the words of a memory mention is sent with it, to find it by its day. Off until the API says it knows it. */
  mentionedDates: false,
  /** Households: sharing memories with other people, and the things of the house. */
  households: false,
  /** Organizations, with their customers, products and orders. */
  companies: false,
  /** PDF and audio can be added to memories. */
  documents: false,
  /** The API reads what memories say: loans, purchases and warranties. */
  factReading: false,
  /** The API warns this phone of what is due in shared spaces. */
  serverNotifications: false,
  /** After saving a memory, what can be done with it is offered. */
  suggestions: false,
  /** Before saving a new memory, an AI fills in what was left empty. */
  assistedSave: false,
  /** Reminders that repeat on some days of the week. */
  series: false,
  /** The chat with the assistant. */
  agent: false,
  /** Only to try it: writing as a customer of a company. */
  companySimulator: false,
}

export type Flag = keyof typeof defaults
type FlagValues = Record<Flag, boolean>

const KEY = 'recuerda.flags'
const names = Object.keys(defaults) as Flag[]

/** Which features are on. Without a connection, the last known values are used. */
export class Flags {
  private values: FlagValues = { ...defaults }
  private readonly subscribers = new Set<() => void>()
  private refreshing: Promise<void> | null = null

  constructor(
    private readonly http: Http,
    private readonly storage: Storage,
  ) {}

  isOn = (flag: Flag): boolean => this.values[flag]

  subscribe = (subscriber: () => void): (() => void) => {
    this.subscribers.add(subscriber)
    return () => this.subscribers.delete(subscriber)
  }

  /** Ready with what was known. The API is asked without making anyone wait. */
  async start(): Promise<void> {
    try {
      this.change(known(JSON.parse((await this.storage.get(KEY)) ?? '{}')))
    } catch {
      // Unreadable: the defaults are used.
    }
    void this.refresh()
  }

  /** Never fails: if the API does not answer, nothing changes. */
  refresh(): Promise<void> {
    this.refreshing ??= this.ask().finally(() => {
      this.refreshing = null
    })
    return this.refreshing
  }

  private async ask(): Promise<void> {
    try {
      const values = await this.http({ method: 'GET', path: '/flags', parse: (body) => known(record(body).flags) })
      this.change(values)
      await this.storage.set(KEY, JSON.stringify(values))
    } catch {
      // An older API, or no connection.
    }
  }

  private change(values: FlagValues): void {
    this.values = values
    for (const subscriber of this.subscribers) subscriber()
  }
}

/** Only the flags of this version of the app. Those that are missing have their default. */
function known(value: unknown): FlagValues {
  const received = isRecord(value) ? value : {}
  const values = { ...defaults }
  for (const name of names) {
    const enabled = received[name]
    if (typeof enabled === 'boolean') values[name] = enabled
  }
  return values
}
