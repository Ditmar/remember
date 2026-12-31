import { alertTime, type Memory } from '@/domain/memory'
import type { KeptData } from '@/session/session'
import type { Storage } from '@/storage/storage'
import { type Alert, type AlertWords, alertsFor, type ArrivedAlert, type Permission, type Phone } from './alerts'

const KEY = 'recuerda.reminders'

/**
 * - `on`: they will arrive.
 * - `undecided`: the phone has not asked for permission yet.
 * - `blocked`: the person said no. Only the settings of the phone can change it.
 * - `off`: turned off in the settings of the app.
 */
export type RemindersStatus = 'on' | 'undecided' | 'blocked' | 'off' | 'unsupported'

/**
 * Keeps the alerts of the phone equal to what is pending. It always compares
 * everything, so whatever failed or changed on another device is put right the
 * next time.
 */
export class Reminders implements KeptData {
  private wanted = true
  private permission: Permission = 'unsupported'
  private readonly listeners = new Set<() => void>()

  /** Null until it is known, and empty after signing out. Until then nothing is touched. */
  private owner: string | null = null
  /** Null until they are known. */
  private memories: readonly Memory[] | null = null
  private changed = false
  private working: Promise<void> | null = null

  constructor(
    private readonly phone: Phone,
    private readonly storage: Storage,
    /** In the language of the app at each moment. */
    private readonly words: () => AlertWords,
  ) {}

  getStatus = (): RemindersStatus => {
    if (this.permission === 'unsupported') return 'unsupported'
    if (!this.wanted) return 'off'
    return this.permission === 'granted' ? 'on' : this.permission
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async start(): Promise<void> {
    this.wanted = (await this.storage.get(KEY).catch(() => null)) !== 'off'
    await this.refresh()
  }

  /** The permission can change outside the app. Call it when the person comes back. */
  async refresh(): Promise<void> {
    this.setPermission(await this.phone.permission().catch(() => this.permission))
  }

  /** Asks for permission, only if it has never been answered and the person wants reminders. */
  async ask(): Promise<void> {
    if (this.getStatus() !== 'undecided') return
    this.setPermission(await this.phone.ask(this.words().channel).catch(() => this.permission))
  }

  async turn(on: boolean): Promise<void> {
    this.wanted = on
    this.tell()
    void this.sync()
    await (on ? this.storage.remove(KEY) : this.storage.set(KEY, 'off')).catch(() => {})
    await this.ask()
  }

  openSettings = (): void => {
    this.phone.openSettings().catch(() => {})
  }

  /** The alerts of any other account are removed at once. */
  async open(owner: string): Promise<void> {
    if (this.owner === owner) return
    this.owner = owner
    this.memories = null
    await this.sync()
  }

  /** Everything that is pending and has a date, whether it has passed or not. */
  update(owner: string, memories: readonly Memory[]): void {
    if (owner !== this.owner) return
    this.memories = memories
    void this.sync()
  }

  async clear(): Promise<void> {
    this.owner = ''
    this.memories = null
    await this.sync()
  }

  /** The language changed: the alerts to come are written again in the new one. */
  rewrite = (): void => {
    void this.sync()
  }

  /** Tells which memory to show. Those of another account are ignored. */
  onOpened(listener: (id: string) => void): () => void {
    return this.phone.onOpened(({ id, owner }) => {
      if (owner === this.owner) listener(id)
    })
  }

  private setPermission(permission: Permission): void {
    if (permission === this.permission) return
    this.permission = permission
    this.tell()
    void this.sync()
  }

  private tell(): void {
    for (const listener of this.listeners) listener()
  }

  /** One at a time, always with the latest. */
  private sync(): Promise<void> {
    this.changed = true
    this.working ??= this.work()
    return this.working
  }

  private async work(): Promise<void> {
    while (this.changed) {
      this.changed = false
      try {
        await this.schedule()
        await this.tidy()
      } catch {
        // Tried again with the next change.
      }
    }
    // Here, and not later, so that a change made right now starts again.
    this.working = null
  }

  private async schedule(): Promise<void> {
    const { owner, memories } = this
    const status = this.getStatus()
    if (owner === null || status === 'unsupported') return
    const before = await this.phone.scheduled()
    const mine = before.filter((alert) => alert.owner === owner)
    // Until the list arrives, the ones that were there stay.
    const words = this.words()
    const after =
      !owner || status !== 'on' ? [] : memories ? alertsFor(owner, memories, new Date(), words.title) : mine

    for (const { id } of before.filter((alert) => !after.some((other) => other.id === alert.id))) {
      if (this.changed) return
      await this.phone.cancel(id)
    }
    for (const alert of after.filter((alert) => !before.some((other) => isSame(alert, other)))) {
      if (this.changed) return
      // One that fails, because its time has just come for example, must not stop the others.
      await this.phone.schedule(alert, words.channel).catch(() => {})
    }
  }

  /** Takes away the ones that arrived and no longer matter: done, deleted, changed or of another account. */
  private async tidy(): Promise<void> {
    if (this.changed || this.owner === null || this.getStatus() === 'unsupported') return
    const soon = Date.now() + 60_000
    // By when it warns: one without a time arrives long before its day ends.
    const due = this.memories?.filter(({ task }) => {
      const at = task && !task.completedAt ? alertTime(task) : null
      return at && at.getTime() <= soon
    })
    const matters = ({ id, owner, isSent }: ArrivedAlert) =>
      owner === this.owner && (isSent || !due || due.some((memory) => memory.id === id))
    for (const alert of await this.phone.arrived()) {
      if (!matters(alert)) await this.phone.dismiss(alert.id)
    }
  }
}

const isSame = (a: Alert, b: Alert) =>
  a.id === b.id && a.owner === b.owner && a.at === b.at && a.title === b.title && a.text === b.text
