import {
  changesBetween,
  contentOf,
  hasChanges,
  type Memory,
  type MemoryChanges,
  type MemoryContent,
  taskStatus,
} from '@/domain/memory'
import type { RequestOptions } from './http'
import { list, memory, nullable, number, record, string } from './parse'

export interface Page {
  items: Memory[]
  next: string | null
  total: number
}

export interface SearchResults {
  /** `keywords` when searching by meaning was not possible. */
  mode: 'meaning' | 'keywords'
  results: {
    memory: Memory
    /** Positions in the text, counted like JavaScript string indexes. */
    highlights: { start: number; end: number }[]
  }[]
}

export type MemoryFilter = 'all' | 'pending'

/** Sends a request in the name of whoever is signed in. */
export type SendAsUser = <T>(request: Omit<RequestOptions<T>, 'token' | 'until'>) => Promise<T>

export class MemoriesApi {
  constructor(
    private readonly send: SendAsUser,
    /** The language people write in now, such as `es`. Search reads each memory in its own. */
    private readonly language: () => string,
  ) {}

  list(filter: MemoryFilter, cursor: string | null, signal?: AbortSignal, limit = 30): Promise<Page> {
    const query = new URLSearchParams({ status: filter, limit: String(limit), ...(cursor && { cursor }) })
    return this.send({
      method: 'GET',
      path: `/memories?${query}`,
      signal,
      parse: (body) => {
        const page = record(body)
        return { items: list(page.items, memory), next: nullable(page.next, string), total: number(page.total) }
      },
    })
  }

  /**
   * What is pending and has a date, the soonest first. Those that have passed
   * are always there; of those to come, it stops once it has `enough`.
   */
  async listDated(enough: number, signal?: AbortSignal): Promise<Memory[]> {
    const now = new Date()
    const dated: Memory[] = []
    let cursor: string | null = null
    do {
      const page: Page = await this.list('pending', cursor, signal, 100)
      const found = page.items.filter((memory) => memory.task?.dueAt)
      dated.push(...found)
      // The ones without a date come last.
      if (found.length < page.items.length) break
      cursor = page.next
    } while (cursor && dated.filter(({ task }) => task && taskStatus(task, now) === 'pending').length < enough)
    return dated
  }

  /** The to-dos whose date is in [from, to), done or not, by time. */
  async onDays(from: Date, to: Date, signal?: AbortSignal): Promise<Memory[]> {
    const query = new URLSearchParams({ dueFrom: from.toISOString(), dueTo: to.toISOString(), limit: '100' })
    const page = await this.send({
      method: 'GET',
      path: `/memories?${query}`,
      signal,
      parse: (body) => list(record(body).items, memory),
    })
    // An API from before these filters ignores them and sends everything.
    return page.filter(({ task }) => {
      const due = task?.dueAt ? new Date(task.dueAt) : null
      return due !== null && due >= from && due < to
    })
  }

  get(id: string, signal?: AbortSignal): Promise<Memory> {
    return this.send({ method: 'GET', path: pathOf(id), signal, parse: memory })
  }

  /**
   * It can be tried again with the same id. If an earlier try did arrive, the
   * API gives back what it saved then, so later corrections are sent as an edit.
   */
  async create(id: string, content: MemoryContent): Promise<Memory> {
    const body = { id, ...content, language: this.language() }
    const saved = await this.send({ method: 'POST', path: '/memories', body, parse: memory })
    const corrections = changesBetween(contentOf(saved), content)
    return hasChanges(corrections) ? this.edit(id, corrections, saved.updatedAt) : saved
  }

  /**
   * `seen` is the `updatedAt` of the version the person was looking at. A new
   * text is in the language people write in now; a new date changes nothing of it.
   */
  edit(id: string, changes: MemoryChanges, seen: string): Promise<Memory> {
    const body = { ...changes, ...(changes.text !== undefined && { language: this.language() }), updatedAt: seen }
    return this.send({ method: 'PATCH', path: pathOf(id), body, parse: memory })
  }

  setCompleted(id: string, completed: boolean): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/${completed ? 'complete' : 'reopen'}`, parse: memory })
  }

  /** It can be sent again with the same `photoId`: it is not added twice. */
  addPhoto(id: string, photoId: string, data: Uint8Array): Promise<void> {
    return this.send({
      method: 'PUT',
      path: photoPath(id, photoId),
      file: { data, type: 'image/jpeg' },
      timeout: 60_000,
      parse: () => undefined,
    })
  }

  removePhoto(id: string, photoId: string): Promise<void> {
    return this.send({ method: 'DELETE', path: photoPath(id, photoId), parse: () => undefined })
  }

  remove(id: string): Promise<void> {
    return this.send({ method: 'DELETE', path: pathOf(id), parse: () => undefined })
  }

  search(query: string, signal?: AbortSignal): Promise<SearchResults> {
    return this.send({
      method: 'POST',
      path: '/search',
      body: { query, limit: 20 },
      signal,
      parse: (body) => {
        const { mode, results } = record(body)
        return {
          mode: mode === 'keywords' ? 'keywords' : 'meaning',
          results: list(results, (value) => {
            const result = record(value)
            return {
              memory: memory(result.memory),
              highlights: list(result.highlights, (range) => {
                const { start, end } = record(range)
                return { start: number(start), end: number(end) }
              }),
            }
          }),
        }
      },
    })
  }
}

const pathOf = (id: string) => `/memories/${encodeURIComponent(id)}`
const photoPath = (id: string, photoId: string) => `${pathOf(id)}/photos/${encodeURIComponent(photoId)}`
