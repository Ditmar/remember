import {
  changesBetween,
  contentOf,
  dateOf,
  hasChanges,
  isToCome,
  type Memory,
  type MemoryChanges,
  type MemoryContent,
  type NoteDate,
  placementOf,
} from '@/domain/memory'
import { findNoteDate, noteDateAfterEdit } from '@/domain/mentionedDate'
import type { Context } from '@/domain/context'
import type { SayableKind } from '@/domain/facts'
import { EVERYONE, isSamePlacement, type Placement } from '@/domain/space'
import type { Suggestion } from '@/domain/suggestions'
import type { RequestOptions } from './http'
import { list, memory, nullable, number, record, repeat, string, withRepeat } from './parse'
import { suggestionsIn } from './suggestions'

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

export interface CreatedMemory {
  saved: Memory
  /** What the API offers to do with it. */
  suggestions: Suggestion[]
}

export type MemoryFilter = 'all' | 'pending'

/** Sends a request in the name of whoever is signed in. */
export type SendAsUser = <T>(request: Omit<RequestOptions<T>, 'token' | 'until'>) => Promise<T>

export class MemoriesApi {
  constructor(
    private readonly send: SendAsUser,
    /** The language people write in now, such as `es`. Search reads each memory in its own. */
    private readonly language: () => string,
    /**
     * Null while suggestions are off: nothing is asked for, and nothing that arrives is read.
     * `region`: the one of the phone, such as `BO`, to understand the numbers written without a country.
     */
    private readonly suggesting: () => { region: string | null } | null = () => null,
    /** Whether the API knows the date that the words of a memory mention. An older one refuses the whole memory. */
    private readonly dating: () => boolean = () => false,
    private readonly timeZone: () => string = () => 'UTC',
  ) {}

  /** `space`: null for the personal one, here and in the rest. */
  list(filter: MemoryFilter, cursor: string | null, signal?: AbortSignal, limit = 30, space: string | null = null): Promise<Page> {
    const query = new URLSearchParams({ ...(space && { spaceId: space }), status: filter, limit: String(limit), ...(cursor && { cursor }) })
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
   * What is pending in the personal space and has a date, the soonest first. Those that have passed
   * are always there; of those still to warn about, it stops once it has `enough`.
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
    } while (cursor && dated.filter((memory) => isToCome(memory, now)).length < enough)
    return dated
  }

  /**
   * The memories whose date is in [from, to), by time: to-dos, done or not, and
   * those that only mention it. Without the latter, if the API doesn't know them.
   */
  async onDays(from: Date, to: Date, signal?: AbortSignal, space: string | null = null): Promise<Memory[]> {
    const isDating = this.dating()
    const [first, last] = isDating ? ['dateFrom', 'dateTo'] : ['dueFrom', 'dueTo']
    const found = new Map<string, Memory>()
    let cursor: string | null = null
    do {
      const query = new URLSearchParams({ ...(space && { spaceId: space }), [first!]: from.toISOString(), [last!]: to.toISOString(), limit: '100', ...(cursor && { cursor }) })
      const page: Pick<Page, 'items' | 'next'> = await this.send({
        method: 'GET',
        path: `/memories?${query}`,
        signal,
        parse: (body) => {
          const { items, next } = record(body)
          return { items: list(items, memory), next: nullable(next ?? null, string) }
        },
      })
      // An API from before these filters ignores them and sends everything.
      const isThere = (each: Memory) => {
        // Its date is the next one, and that day has another. An API that knows them does not ignore the filters.
        if (each.task?.repeat) return true
        const date = isDating || each.task?.dueAt ? dateOf(each) : null
        return date !== null && new Date(date.at) >= from && new Date(date.at) < to
      }
      for (const each of page.items) if (isThere(each)) found.set(each.id, each)
      cursor = page.items.every(isThere) ? page.next : null
    } while (cursor)
    return [...found.values()]
  }

  /** The latest ones that are about a customer of a company. */
  async about(space: string, customerId: string, signal?: AbortSignal): Promise<Memory[]> {
    const query = new URLSearchParams({ spaceId: space, customerId, limit: '50' })
    return this.send({ method: 'GET', path: `/memories?${query}`, signal, parse: (body) => list(record(body).items, memory) })
  }

  get(id: string, signal?: AbortSignal): Promise<Memory> {
    return this.send({ method: 'GET', path: pathOf(id), signal, parse: memory })
  }

  /** What an AI reads in some words before they are saved. Null if it could not. `writtenAt`: as in `create`. */
  contextOf(text: string, writtenAt: Date): Promise<Context | null> {
    return this.send({
      method: 'POST',
      path: '/memories/context',
      body: { text, timeZone: this.timeZone(), writtenAt: writtenAt.toISOString() },
      // Someone is waiting to save, and it can be saved without it.
      timeout: 10_000,
      parse: (body) => nullable(record(body).context, context),
    })
  }

  /**
   * It can be tried again with the same id. If an earlier try did arrive, the
   * API gives back what it saved then, so later corrections are sent as an edit.
   * What was suggested for other words is forgotten. `writtenAt` says which day
   * "tomorrow" is, if it waited on the device before being sent. `about`: the day
   * that the API read in the words, for when the phone finds none.
   */
  async create(id: string, content: MemoryContent, writtenAt = new Date(), to: Placement = PERSONAL, customerId?: string, about: NoteDate | null = null): Promise<CreatedMemory> {
    const region = this.suggesting()?.region
    const { checklist, ...others } = content
    const written = sent({ ...others, ...(checklist.length > 0 && { checklist }) })
    const mentionedDate = this.mentioned((language) => findNoteDate(content.text, language, writtenAt) ?? about)
    const body = { id, ...placed(to), ...(customerId && { customerId }), ...written, language: this.language(), ...(mentionedDate && { mentionedDate }), ...(region && { region }) }
    const created = await this.send({
      method: 'POST',
      path: '/memories',
      body,
      parse: (answer) => ({ saved: memory(answer), suggestions: this.suggesting() ? suggestionsIn(answer) : [] }),
    })
    const corrections = changesBetween(contentOf(created.saved), content)
    const isThere = isSamePlacement(placementOf(created.saved), to)
    if (!hasChanges(corrections) && isThere) return created
    const edited = hasChanges(corrections)
      ? await this.edit(id, corrections, created.saved.updatedAt, { before: created.saved, at: writtenAt })
      : created.saved
    return {
      saved: isThere ? edited : await this.move(id, to, edited.updatedAt),
      suggestions: corrections.text === undefined ? created.suggestions : [],
    }
  }

  /**
   * `seen` is the `updatedAt` of the version the person was looking at. A new
   * text is in the language people write in now; a new date changes nothing of it.
   * `written`: the memory it had been, and when the new text was written.
   */
  edit(id: string, changes: MemoryChanges, seen: string, written?: { before: Memory; at: Date }): Promise<Memory> {
    const { text } = changes
    const at = written?.at ?? new Date()
    // Without one, the API forgets the date of the words from before.
    const mentionedDate =
      text !== undefined &&
      this.mentioned((language) => (written ? noteDateAfterEdit(written.before, text, language, at) : findNoteDate(text, language, at)))
    const body = {
      ...sent(changes),
      ...(text !== undefined && { language: this.language() }),
      ...(mentionedDate && { mentionedDate }),
      updatedAt: seen,
    }
    return this.send({ method: 'PATCH', path: pathOf(id), body, parse: memory })
  }

  /** To another space, or for other people. Only who wrote it can. */
  move(id: string, to: Placement, seen: string): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/move`, body: { ...placed(to), updatedAt: seen }, parse: memory })
  }

  /** Of a series, only the next one. `seen`: the date of the one that the person saw, so that trying again never does two. */
  setCompleted(id: string, completed: boolean, seen: string | null = null): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/${completed ? 'complete' : 'reopen'}`, ...(completed && seen && { body: { dueAt: seen } }), parse: memory })
  }

  /** Checks off one item of the list. The to-do stays as it was. */
  setItemCompleted(id: string, itemId: string, completed: boolean): Promise<Memory> {
    const path = `${pathOf(id)}/checklist/${encodeURIComponent(itemId)}/${completed ? 'complete' : 'reopen'}`
    return this.send({ method: 'POST', path, parse: memory })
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

  /** As with the photos. The name is the one of the file. */
  addDocument(id: string, { id: documentId, name, type }: { id: string; name: string; type: string }, data: Uint8Array): Promise<void> {
    return this.send({
      method: 'PUT',
      path: `${documentPath(id, documentId)}?${new URLSearchParams({ name })}`,
      file: { data, type },
      timeout: 120_000,
      parse: () => undefined,
    })
  }

  removeDocument(id: string, documentId: string): Promise<void> {
    return this.send({ method: 'DELETE', path: documentPath(id, documentId), parse: () => undefined })
  }

  /** Reads again a photo or a document that could not be read. */
  readAgain(id: string, fileId: string): Promise<void> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/files/${encodeURIComponent(fileId)}/read`, parse: () => undefined })
  }

  /** `right`: what it should say, if it was wrong. */
  confirmFact(id: string, factId: string, right?: { value?: string; thing?: string; person?: string }): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/facts/${encodeURIComponent(factId)}/confirm`, ...(right && { body: right }), parse: memory })
  }

  rejectFact(id: string, factId: string): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/facts/${encodeURIComponent(factId)}/reject`, parse: memory })
  }

  /** Something that a person knows. It takes the place of what was said before. */
  sayFact(id: string, kind: SayableKind, value: string): Promise<Memory> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/facts`, body: { kind, value }, parse: memory })
  }

  remove(id: string): Promise<void> {
    return this.send({ method: 'DELETE', path: pathOf(id), parse: () => undefined })
  }

  /** It only helps to find the memory, so if it can't be read, it is saved without it. */
  private mentioned(read: (language: string) => NoteDate | null): NoteDate | null {
    if (!this.dating()) return null
    try {
      return read(this.language())
    } catch {
      return null
    }
  }

  search(query: string, signal?: AbortSignal, space: string | null = null): Promise<SearchResults> {
    return this.send({
      method: 'POST',
      path: '/search',
      body: { ...(space && { spaceId: space }), query, limit: 20 },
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

/**
 * An API from before dates without a time refuses the whole memory if it sees
 * `hasTime`, so it only goes when there is no time. A date that gets one is
 * another date, and the API gives those a time.
 */
function sent({ task, ...others }: MemoryChanges): object {
  if (!task) return { ...others, ...(task === null && { task }) }
  const { dueAt, hasTime, repeat } = task
  // Nor does it know those that repeat.
  return { ...others, task: { dueAt, ...(dueAt !== null && !hasTime && { hasTime }), ...(repeat !== undefined && { repeat }) } }
}

function context(value: unknown): Context {
  const { person, place, item, task, mentionedDate } = record(value)
  return {
    person: nullable(person, string),
    place: nullable(place, string),
    item: nullable(item, string),
    task: nullable(task, (value) => {
      const { dueAt, hasTime, repeat: series } = record(value)
      return { dueAt: nullable(dueAt, string), hasTime: hasTime === true, ...withRepeat(series, repeat) }
    }),
    mentionedDate: nullable(mentionedDate, (value) => {
      const { at, hasTime } = record(value)
      return { at: string(at), hasTime: hasTime === true }
    }),
  }
}

const PERSONAL: Placement = { space: null, audience: EVERYONE }

/** An API from before spaces refuses these fields, so they only go when they say something. */
const placed = ({ space, audience }: Placement): object =>
  space === null ? {} : { spaceId: space, ...(!isSamePlacement({ space, audience }, { space, audience: EVERYONE }) && { audience }) }

const pathOf = (id: string) => `/memories/${encodeURIComponent(id)}`
const documentPath = (id: string, documentId: string) => `${pathOf(id)}/documents/${encodeURIComponent(documentId)}`
const photoPath = (id: string, photoId: string) => `${pathOf(id)}/photos/${encodeURIComponent(photoId)}`
