import type { ChecklistEntry, ChecklistItem } from '@/domain/checklist'
import type { Memory } from '@/domain/memory'

interface Call {
  method: string
  path: string
  body: Record<string, unknown>
  /** What was sent as it is, such as a photo. */
  file: { data: unknown; type: string } | undefined
  token: string | undefined
}

interface Answer {
  status: number
  body?: unknown
}

/** Without the fields that an older API does not have, unless a test says them. */
type FakeTask = Omit<Memory['task'] & object, 'hasTime'> & { hasTime?: boolean }
type NewMemory = Omit<Partial<Memory>, 'task'> & { task?: FakeTask | null }
type FakeMemory = Memory & { owner: string; checklist: ChecklistItem[] }

const error = (status: number, code: string, message: string, fields?: Record<string, string>): Answer => ({
  status,
  body: { error: { code, message, ...(fields && { fields }) } },
})

const withTime = (task: FakeTask | null): Memory['task'] =>
  task && { ...task, hasTime: task.dueAt !== null && task.hasTime !== false }

/** An API in memory that follows the rules of the real one, in place of `fetch`. */
export class FakeApi {
  readonly calls: Call[] = []
  readonly memories = new Map<string, FakeMemory>()
  /** Access tokens that still work, and whose they are. */
  readonly access = new Map<string, string>()
  readonly refresh = new Map<string, string>()
  searchMode: 'meaning' | 'keywords' = 'meaning'
  online = true
  readonly flags: Record<string, boolean> = { emailVerification: true, photos: true }
  /** What comes with the answer to a new memory, whatever the flag says. */
  suggestions: unknown = undefined
  /** False for an API from before lists and dates without a time: it does not send them, and refuses them. */
  knowsLists = true
  /** False for an API from before the dates that memories mention: it neither sends nor accepts them, nor finds by them. */
  knowsDates = true
  /** The phones that it can warn, by whose they are. */
  readonly devices = new Map<string, Call['body']>()
  /** Emails that someone proved to own. */
  readonly verified = new Set<string>()
  /** Runs before each answer. It can wait, fail or answer in place of the API. */
  before: (call: Call) => Promise<Answer | void> | Answer | void = () => {}
  /** The request arrives, but its answer gets lost. */
  loseNextAnswer = false
  private count = 0
  private readonly codes = new Map<string, string>()
  /** The time of its next change. */
  clock = Date.parse('2026-11-09T12:00:00.000Z')

  readonly fetch = jest.fn(async (url: string, init: RequestInit = {}): Promise<Response> => {
    const { pathname, search } = new URL(url)
    const headers = (init.headers ?? {}) as Record<string, string>
    const call: Call = {
      method: init.method ?? 'GET',
      path: pathname.replace('/v1', '') + search,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : {},
      file: init.body && typeof init.body !== 'string' ? { data: init.body, type: headers['Content-Type'] ?? '' } : undefined,
      token: headers.Authorization?.replace('Bearer ', ''),
    }
    this.calls.push(call)
    const cancelled = new Promise<never>((_, reject) => {
      const fail = () => reject(new DOMException('Aborted', 'AbortError'))
      if (init.signal?.aborted) fail()
      init.signal?.addEventListener('abort', fail)
    })
    cancelled.catch(() => {})
    const answer = async () => {
      if (!this.online) throw new TypeError('Network request failed')
      const result = (await this.before(call)) ?? this.answer(call)
      if (this.loseNextAnswer) {
        this.loseNextAnswer = false
        throw new TypeError('Network request failed')
      }
      return result
    }
    const { status, body } = await Promise.race([answer(), cancelled])
    const text = body === undefined ? '' : JSON.stringify(body)
    return { ok: status < 400, status, text: async () => text } as Response
  })

  /** Saves something as if it came from another device. */
  add(owner: string, { task, checklist, ...memory }: NewMemory & { text: string }): FakeMemory {
    const now = this.now()
    const id = `00000000-0000-4000-8000-${String(++this.count).padStart(12, '0')}`
    const saved = { id, person: null, place: null, item: null, task: withTime(task ?? null), photos: [], mentionedDate: null, createdAt: now, updatedAt: now, ...memory, checklist: checklist ?? [], owner }
    this.memories.set(saved.id, saved)
    return saved
  }

  edit(id: string, { checklist, ...changes }: Partial<Memory>): void {
    const current = this.memories.get(id)
    if (current) this.memories.set(id, { ...current, ...changes, checklist: checklist ?? current.checklist, updatedAt: this.now() })
  }

  /** Ends every session, as if someone had closed them all. */
  endSessions(): void {
    this.access.clear()
    this.refresh.clear()
  }

  callsTo(method: string, path: string | RegExp): Call[] {
    return this.calls.filter((call) => call.method === method && (path instanceof RegExp ? path.test(call.path) : call.path === path))
  }

  open(email: string) {
    const number = ++this.count
    const tokens = { accessToken: `access-${number}`, refreshToken: `refresh-${number}` }
    this.access.set(tokens.accessToken, email)
    this.refresh.set(tokens.refreshToken, email)
    return { ...tokens, expiresIn: 900, user: { id: `user-${email}`, email } }
  }

  private now(): string {
    this.clock += 1000
    return new Date(this.clock).toISOString()
  }

  private answer({ method, path, body, file, token }: Call): Answer {
    const route = `${method} ${path.split('?')[0]}`
    if (route === 'GET /flags') return { status: 200, body: { flags: this.flags } }
    if (route === 'POST /auth/sessions/without-code') {
      const email = body.email as string
      if (this.flags.emailVerification || this.verified.has(email)) {
        return error(403, 'code_required', 'Sign in with a code sent to your email.')
      }
      return { status: 200, body: this.open(email) }
    }
    if (route === 'POST /auth/codes') {
      const codeId = `code-${++this.count}`
      this.codes.set(codeId, body.email as string)
      return { status: 202, body: { codeId, expiresIn: 600, resendIn: 60 } }
    }
    if (route === 'POST /auth/sessions') {
      const email = this.codes.get(body.codeId as string)
      if (!email || body.code !== '482163') return error(401, 'invalid_code', "That code isn't right or has expired.")
      this.verified.add(email)
      return { status: 200, body: this.open(email) }
    }
    if (route === 'POST /auth/sessions/refresh') {
      const email = this.refresh.get(body.refreshToken as string)
      if (!email) return error(401, 'unauthenticated', 'Your session has ended. Sign in again.')
      this.refresh.delete(body.refreshToken as string)
      return { status: 200, body: this.open(email) }
    }

    const owner = this.access.get(token ?? '')
    if (!owner) return error(401, 'unauthenticated', 'Sign in again.')
    if (route === 'PUT /devices/current' || route === 'DELETE /devices/current') {
      if (method === 'PUT') this.devices.set(owner, body)
      else this.devices.delete(owner)
      return { status: 204 }
    }
    if (route === 'DELETE /auth/sessions/current') {
      this.access.delete(token ?? '')
      this.devices.delete(owner)
      return { status: 204 }
    }
    if (route === 'DELETE /me') {
      for (const [id, memory] of this.memories) if (memory.owner === owner) this.memories.delete(id)
      this.endSessions()
      return { status: 204 }
    }
    return this.answerMemories(owner, method, path, body, file)
  }

  private answerPhotos(memory: FakeMemory, method: string, photoId: string, file: Call['file']): Answer {
    const existing = memory.photos.find(({ id }) => id === photoId)
    if (method === 'DELETE') {
      if (!existing) return error(404, 'not_found', "We couldn't find that photo.")
      memory.photos = memory.photos.filter(({ id }) => id !== photoId)
      return { status: 204 }
    }
    if (existing) return { status: 200, body: existing }
    if (!this.flags.photos) return error(403, 'feature_off', 'Photos are not available right now.')
    if (!(file?.data instanceof Uint8Array) || file.type !== 'image/jpeg') {
      return error(415, 'invalid_photo', 'Use a photo in JPEG, PNG or WebP.')
    }
    if (memory.photos.length >= 4) return error(409, 'too_many_photos', 'A memory can have up to 4 photos.')
    const photo = { id: photoId, url: `https://photos.test/${photoId}` }
    memory.photos = [...memory.photos, photo]
    return { status: 201, body: photo }
  }

  private answerMemories(owner: string, method: string, path: string, body: Call['body'], file: Call['file']): Answer {
    const mine = [...this.memories.values()]
      .filter((memory) => memory.owner === owner)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const present = ({ owner: _, checklist, task, mentionedDate, ...others }: FakeMemory) => {
      const memory = { ...others, ...(this.knowsDates && { mentionedDate }) }
      if (this.knowsLists) return { ...memory, task, checklist, indexed: true }
      return { ...memory, task: task && { dueAt: task.dueAt, completedAt: task.completedAt }, indexed: true }
    }
    const sentTask = body.task as Partial<Memory['task'] & object> | null | undefined
    const sentList = body.checklist as ChecklistEntry[] | undefined
    if (!this.knowsLists && (sentList !== undefined || (sentTask && 'hasTime' in sentTask))) {
      return error(400, 'invalid_input', 'Check the information.', { '': 'Unrecognized key' })
    }
    if (!this.knowsDates && 'mentionedDate' in body) {
      return error(400, 'invalid_input', 'Check the information.', { '': 'Unrecognized key' })
    }
    const listOf = (current: ChecklistItem[]) =>
      sentList?.map(({ id, text, completed }) => ({
        id,
        text,
        completedAt: completed ? (current.find((item) => item.id === id)?.completedAt ?? this.now()) : null,
      }))

    if (method === 'GET' && path.startsWith('/memories?')) {
      const query = new URLSearchParams(path.split('?')[1])
      let all = query.get('status') === 'pending' ? mine.filter((m) => m.task && !m.task.completedAt) : mine
      const [dueFrom, dueTo] = [query.get('dueFrom'), query.get('dueTo')]
      if (dueFrom || dueTo) {
        all = all
          .filter(({ task }) => task?.dueAt && (!dueFrom || task.dueAt >= dueFrom) && (!dueTo || task.dueAt < dueTo))
          .sort((a, b) => a.task!.dueAt!.localeCompare(b.task!.dueAt!))
      }
      const [dateFrom, dateTo] = [query.get('dateFrom'), query.get('dateTo')]
      if (this.knowsDates && dateFrom && dateTo) {
        const dateOf = (m: FakeMemory) => m.task?.dueAt ?? m.mentionedDate?.at ?? ''
        all = all.filter((m) => dateOf(m) >= dateFrom && dateOf(m) < dateTo).sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
      }
      for (const detail of ['person', 'place', 'item'] as const) {
        const wanted = query.get(detail)?.toLowerCase()
        if (wanted) all = all.filter((m) => m[detail]?.toLowerCase() === wanted)
      }
      const from = Number(query.get('cursor') ?? 0)
      const next = from + 30 < all.length ? String(from + 30) : null
      return { status: 200, body: { items: all.slice(from, from + 30).map(present), next, total: all.length } }
    }
    if (method === 'POST' && path === '/search') {
      const words = String(body.query).toLowerCase().match(/\p{L}{4,}/gu) ?? []
      const found = mine.filter((memory) => words.some((word) => memory.text.toLowerCase().includes(word)))
      const results = found.map((memory) => {
        const start = memory.person ? memory.text.indexOf(memory.person) : -1
        const highlights = memory.person && start >= 0 ? [{ start, end: start + memory.person.length }] : []
        return { memory: present(memory), highlights }
      })
      return { status: 200, body: { mode: this.searchMode, results } }
    }
    if (method === 'POST' && path === '/memories') {
      const existing = this.memories.get(body.id as string)
      // As the real one: nothing for words that are not the saved ones.
      const answer = (memory: FakeMemory) => ({
        ...present(memory),
        ...(this.suggestions !== undefined && memory.text === body.text && { suggestions: this.suggestions }),
      })
      if (existing) return { status: 200, body: answer(existing) }
      const { region: _, task: __, checklist: ___, ...content } = body
      const memory = this.add(owner, {
        ...(content as Partial<Memory>),
        text: body.text as string,
        task: sentTask ? { dueAt: sentTask.dueAt ?? null, hasTime: sentTask.hasTime ?? true, completedAt: null } : null,
        checklist: listOf([]) ?? [],
      })
      return { status: 201, body: answer(memory) }
    }

    const [, , id = '', action, photoId = ''] = path.split('/')
    const memory = this.memories.get(id)
    if (!memory || memory.owner !== owner) return error(404, 'not_found', "We couldn't find that memory.")
    if (action === 'photos') return this.answerPhotos(memory, method, photoId, file)
    if (method === 'DELETE') {
      this.memories.delete(id)
      return { status: 204 }
    }
    if (method === 'PATCH') {
      const { updatedAt, task: _, checklist: __, ...changes } = body as Partial<Memory>
      if (updatedAt !== memory.updatedAt) return error(409, 'conflict', 'This memory changed on another device.')
      const dueAt = sentTask?.dueAt ?? null
      const kept = dueAt === memory.task?.dueAt ? memory.task?.hasTime : true
      const task = sentTask && withTime({ dueAt, hasTime: sentTask.hasTime ?? kept ?? true, completedAt: memory.task?.completedAt ?? null })
      const checklist = listOf(memory.checklist)
      // As the real one: the date of other words is forgotten.
      const isRewritten = changes.text !== undefined && changes.text !== memory.text
      const mentionedDate = changes.mentionedDate ?? (isRewritten ? null : memory.mentionedDate)
      this.edit(id, { ...changes, mentionedDate, ...(task !== undefined && { task }), ...(checklist && { checklist }) })
    }
    if (action === 'checklist') {
      const item = this.knowsLists && memory.checklist.find((each) => each.id === photoId)
      if (!item) return error(404, 'not_found', "We couldn't find that item of the list.")
      const completed = path.endsWith('/complete')
      if (completed !== (item.completedAt !== null)) {
        const completedAt = completed ? this.now() : null
        this.edit(id, { checklist: memory.checklist.map((each) => (each === item ? { ...each, completedAt } : each)) })
      }
    }
    if (action === 'complete' && memory.task) this.edit(id, { task: { ...memory.task, completedAt: this.now() } })
    if (action === 'reopen' && memory.task) this.edit(id, { task: { ...memory.task, completedAt: null } })
    return { status: 200, body: present(this.memories.get(id) as FakeMemory) }
  }
}
