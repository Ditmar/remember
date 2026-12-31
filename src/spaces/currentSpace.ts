import type { KeptData } from '@/session/session'
import type { Storage } from '@/storage/storage'

const KEY = 'recuerda.space'

/** The space that the lists show. `id` is null for the personal one. */
export interface Choice {
  id: string | null
  /** Someone chose it. Otherwise it is only where everything starts. */
  chosen: boolean
}

const START: Choice = { id: null, chosen: false }

/** Remembers on the phone, for one account, which space the person is looking at. */
export class CurrentSpace implements KeptData {
  private choice = START
  private owner = ''
  private readonly listeners = new Set<() => void>()

  constructor(private readonly storage: Storage) {}

  get = (): Choice => this.choice

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async open(owner: string): Promise<void> {
    if (this.owner === owner) return
    const saved = await this.read()
    this.owner = owner
    this.change(saved?.owner === owner ? { id: saved.id, chosen: true } : START)
  }

  async clear(): Promise<void> {
    this.owner = ''
    this.change(START)
    await this.storage.remove(KEY).catch(() => {})
  }

  choose(id: string | null): void {
    if (!this.owner) return
    this.change({ id, chosen: true })
    this.storage.set(KEY, JSON.stringify({ owner: this.owner, id })).catch(() => {})
  }

  private change(choice: Choice): void {
    this.choice = choice
    for (const listener of this.listeners) listener()
  }

  private async read(): Promise<{ owner: string; id: string | null } | null> {
    try {
      return JSON.parse((await this.storage.get(KEY)) ?? 'null')
    } catch {
      return null
    }
  }
}
