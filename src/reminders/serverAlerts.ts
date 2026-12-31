import type { SendAsUser } from '@/api/memories'
import type { KeptData } from '@/session/session'
import type { Storage } from '@/storage/storage'
import type { PushAddress } from './alerts'

const KEY = 'recuerda.alerts.content'
/** Kept, so that turning reminders off without a connection is still told after closing the app. */
const KNOWN = 'recuerda.alerts.known'

interface Ports {
  send: SendAsUser
  storage: Storage
  /** Null if this phone can't be reached from outside. */
  address: () => Promise<PushAddress | null>
  /** The API can warn phones, and the person wants reminders on this one. */
  isWanted: () => boolean
  language: () => 'es' | 'en'
  timeZone: () => string | null
}

/**
 * Tells the API how to warn this phone of what other people share. The reminders
 * of what is only one's own are scheduled on the phone, and need none of this.
 */
export class ServerAlerts implements KeptData {
  private showsContent = false
  /** What the API knows of this phone. Null: nothing. Empty: something from another day. */
  private told: string | null = null
  private changed = false
  private working: Promise<void> | null = null
  private readonly listeners = new Set<() => void>()

  constructor(private readonly ports: Ports) {}

  getShowsContent = (): boolean => this.showsContent

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Whoever signs in decides again: the words of their memories go through Apple or Google. */
  async open(owner: string): Promise<void> {
    const kept = (key: string) => this.ports.storage.get(key).catch(() => null)
    this.told = (await kept(KNOWN)) === owner ? '' : null
    this.setShowsContent((await kept(KEY)) === owner)
  }

  /** The API forgets the phone when the session ends. */
  async clear(): Promise<void> {
    this.told = null
    this.setShowsContent(false)
    for (const key of [KEY, KNOWN]) await this.ports.storage.remove(key).catch(() => {})
  }

  async show(content: boolean, owner: string): Promise<void> {
    this.setShowsContent(content)
    await (content ? this.ports.storage.set(KEY, owner) : this.ports.storage.remove(KEY)).catch(() => {})
    await this.sync(owner)
  }

  /** Call it when something may have changed, while someone is signed in. It never fails: the next time puts it right. */
  sync = (owner: string): Promise<void> => {
    this.changed = true
    this.working ??= this.work(owner)
    return this.working
  }

  private async work(owner: string): Promise<void> {
    while (this.changed) {
      this.changed = false
      try {
        await this.tell(owner)
      } catch {
        // Tried again with the next change, or when the app comes back.
      }
    }
    this.working = null
  }

  private async tell(owner: string): Promise<void> {
    const { send, storage, address, isWanted, language, timeZone } = this.ports
    const zone = timeZone()
    const phone = isWanted() && zone ? await address() : null
    if (!phone) {
      // Only if it was told before: an older API does not know about phones.
      if (this.told === null) return
      await send({ method: 'DELETE', path: '/devices/current', parse: () => undefined })
      this.told = null
      await storage.remove(KNOWN).catch(() => {})
      return
    }
    const body = { ...phone, timeZone: zone, language: language(), showsContent: this.showsContent }
    const now = JSON.stringify(body)
    if (now === this.told) return
    await storage.set(KNOWN, owner).catch(() => {})
    await send({ method: 'PUT', path: '/devices/current', body, parse: () => undefined })
    this.told = now
  }

  private setShowsContent(value: boolean): void {
    this.showsContent = value
    for (const listener of this.listeners) listener()
  }
}
