import { type Draft, isEmptyDraft, restoredDraft } from '@/domain/draft'
import type { KeptData } from '@/session/session'
import type { Storage } from './storage'

const KEY = 'recuerda.drafts.v1'

/** `new`, or the id of the memory that is being edited. */
export type DraftKey = 'new' | (string & {})

/**
 * What people were writing. It belongs to one account: it survives an expired
 * session, but nobody else who signs in on the same device ever sees it.
 */
export class Drafts implements KeptData {
  private owner = ''
  private drafts: Record<string, Draft> = {}
  private writing: Promise<void> | null = null
  private changed = false

  constructor(private readonly storage: Storage) {}

  /** Call it when someone signs in, before showing anything. */
  async open(owner: string): Promise<void> {
    if (this.owner === owner) return
    const saved = await this.read()
    this.owner = owner
    this.drafts = saved?.owner === owner ? Object.fromEntries(Object.entries(saved.drafts).map(([key, draft]) => [key, restoredDraft(draft)])) : {}
    if (saved && saved.owner !== owner) await this.save()
  }

  get(key: DraftKey): Draft | undefined {
    return this.drafts[key]
  }

  set(key: DraftKey, draft: Draft): void {
    if (!this.owner) return
    if (key === 'new' && isEmptyDraft(draft)) return this.remove(key)
    this.drafts[key] = draft
    void this.save()
  }

  remove(key: DraftKey): void {
    if (!(key in this.drafts)) return
    delete this.drafts[key]
    void this.save()
  }

  get isEmpty(): boolean {
    return Object.keys(this.drafts).length === 0
  }

  async clear(): Promise<void> {
    this.owner = ''
    this.drafts = {}
    await this.save()
  }

  private async read(): Promise<{ owner: string; drafts: Record<string, Draft> } | null> {
    try {
      return JSON.parse((await this.storage.get(KEY)) ?? 'null')
    } catch {
      return null
    }
  }

  /** One write at a time, always with the latest. If it fails, the draft is still in memory. */
  private save(): Promise<void> {
    this.changed = true
    this.writing ??= this.write()
    return this.writing
  }

  private async write(): Promise<void> {
    while (this.changed) {
      this.changed = false
      try {
        if (this.isEmpty) await this.storage.remove(KEY)
        else await this.storage.set(KEY, JSON.stringify({ owner: this.owner, drafts: this.drafts }))
      } catch {
        // Tried again with the next change.
      }
    }
    // Here, and not later, so that a change made right now starts again.
    this.writing = null
  }
}
