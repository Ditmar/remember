import { ANSWER_MS, type ChatAction, type ChatMessage, onlyDateIn, type Proposal, type Proposed, type Sent } from '@/domain/chat'
import type { SendAsUser } from './memories'
import { list, nullable, oneOf, record, rule, string, withRepeat } from './parse'

/** How many are asked for each time. */
export const PAGE = 30

interface Speaker {
  /** Of the app: the assistant answers in it. */
  app: () => 'es' | 'en'
  /** Of what people write. */
  written: () => string
  timeZone: () => string
}

/** The conversation with the assistant. Each space has its own. */
export class ChatApi {
  constructor(
    private readonly send: SendAsUser,
    private readonly speaker: Speaker,
  ) {}

  /** The latest, the oldest first. `before`: the `at` of the first one that is known. */
  list(space: string | null, before: string | null, signal?: AbortSignal): Promise<ChatMessage[]> {
    const query = new URLSearchParams({ limit: String(PAGE), ...(space && { spaceId: space }), ...(before && { before }) })
    return this.send({ method: 'GET', path: `/chat/messages?${query}`, signal, parse: (body) => list(record(body).items, message) })
  }

  /** With the same id it is answered once, however many times it is sent. Null: it is still being answered. */
  say({ id, space, text }: Sent): Promise<ChatMessage | null> {
    return this.post(id, space, { type: 'text', text }, onlyDateIn(text, this.speaker.written(), new Date()))
  }

  /** Accepts or rejects what the assistant proposed. */
  press(id: string, space: string | null, button: string): Promise<ChatMessage | null> {
    return this.post(id, space, { type: 'button', button })
  }

  /** What was saved in it stays. */
  clear(space: string | null): Promise<void> {
    return this.send({ method: 'DELETE', path: `/chat/messages${space ? `?spaceId=${space}` : ''}`, parse: () => undefined })
  }

  private post(id: string, space: string | null, content: object, mentioned: object | null = null): Promise<ChatMessage | null> {
    const { app, timeZone } = this.speaker
    return this.send({
      method: 'POST',
      path: '/chat/messages',
      body: { id, ...(space && { spaceId: space }), language: app(), timeZone: timeZone(), ...(mentioned && { mentioned }), content },
      timeout: ANSWER_MS,
      parse: (body) => {
        const { status, message: answer } = record(body)
        return oneOf('answered', 'busy')(status) === 'busy' ? null : message(answer)
      },
    })
  }
}

function proposed(value: unknown): Proposed {
  const { text, person, place, item, task, checklist } = record(value)
  return {
    text: string(text),
    person: nullable(person, string),
    place: nullable(place, string),
    item: nullable(item, string),
    task: nullable(task, (value) => {
      const { dueAt, hasTime, repeat } = record(value)
      return { dueAt: nullable(dueAt, string), hasTime: hasTime === true, ...withRepeat(repeat, rule) }
    }),
    checklist: list(checklist, string),
  }
}

function proposal(value: unknown): Proposal {
  const { why, before, after } = record(value)
  return { why: list(why, oneOf('shared', 'replaces')), before: nullable(before, proposed), after: proposed(after) }
}

function action(value: unknown): ChatAction {
  const data = record(value)
  return {
    id: string(data.id),
    status: oneOf('proposed', 'accepted', 'done', 'failed', 'cancelled', 'expired')(data.status),
    proposal: nullable(data.proposal, proposal),
    expiresAt: string(data.expiresAt),
    memory: nullable(data.memory, (value) => {
      const { id, text, due } = record(value)
      return {
        id: string(id),
        text: string(text),
        due: nullable(due, (value) => {
          const { at, hasTime, repeat } = record(value)
          return { at: string(at), hasTime: hasTime === true, ...withRepeat(repeat, rule) }
        }),
      }
    }),
    buttons: list(data.buttons, (value) => {
      const { id, choice } = record(value)
      return { id: string(id), choice: oneOf('accept', 'reject')(choice) }
    }),
  }
}

function message(value: unknown): ChatMessage {
  const data = record(value)
  return {
    id: string(data.id),
    author: oneOf('person', 'assistant')(data.author),
    text: string(data.text),
    at: string(data.at),
    replyTo: nullable(data.replyTo, string),
    isErased: data.isErased === true,
    reply: nullable(data.reply, (value) => {
      const { kind, sources, actions } = record(value)
      return {
        kind: string(kind),
        sources: list(sources, (value) => {
          const { memoryId, text } = record(value)
          return { memoryId: string(memoryId), text: string(text) }
        }),
        actions: list(actions, action),
      }
    }),
  }
}
