import { alertTime, type NoteDate } from './memory'
import { findMentionedDate } from './mentionedDate'
import { dateOfDay, type Rule } from './repeat'
import { endOfDay } from './dates'

/** What someone and the assistant say to each other, as the API returns it. */
export interface ChatMessage {
  id: string
  author: 'person' | 'assistant'
  text: string
  at: string
  /** Of the assistant: the message that it answers. */
  replyTo: string | null
  /** It told of a memory that is no longer there for this person. */
  isErased: boolean
  /** Null in those of the person. */
  reply: ChatReply | null
}

export interface ChatReply {
  /** Only `refused` and `unavailable` change how it looks. */
  kind: string
  sources: ChatSource[]
  actions: ChatAction[]
}

export interface ChatSource {
  memoryId: string
  text: string
}

export type ActionStatus = 'proposed' | 'accepted' | 'done' | 'failed' | 'cancelled' | 'expired'

/** What was written, or waits for the person: this, and not what the text says. */
export interface ChatAction {
  id: string
  status: ActionStatus
  proposal: Proposal | null
  expiresAt: string
  /** What was saved, as it is now. Null if it is no longer there. */
  memory: SavedMemory | null
  buttons: ChatButton[]
}

export interface SavedMemory {
  id: string
  text: string
  /** While it is still to be done. */
  due: (NoteDate & { repeat?: Rule }) | null
}

export interface ChatButton {
  id: string
  choice: 'accept' | 'reject'
}

export interface Proposal {
  /** `shared`: others will see it. `replaces`: something that is there goes. */
  why: ('shared' | 'replaces')[]
  /** Null if it is new. */
  before: Proposed | null
  after: Proposed
}

export interface Proposed {
  text: string
  person: string | null
  place: string | null
  item: string | null
  task: { dueAt: string | null; hasTime: boolean; repeat?: Rule } | null
  checklist: string[]
}

/** What the person sent from this phone. */
export interface Sent {
  id: string
  /** Null: the personal one. */
  space: string | null
  text: string
}

/** Whether the phone has something new to warn about. */
export const hasAlertToCome = (actions: ChatAction[], now: Date): boolean =>
  actions.some(({ memory }) => {
    if (memory?.due?.repeat && endOfDay(dateOfDay(memory.due.repeat.until)) > now) return true
    const at = memory?.due && alertTime({ dueAt: memory.due.at, hasTime: memory.due.hasTime })
    return Boolean(at && at > now)
  })

/** Longer than the assistant takes. After it, nobody is answering. */
export const ANSWER_MS = 90_000
export const MAX_MESSAGE = 2_000

export type Waiting = 'thinking' | 'failed' | 'forgotten'
export interface Line {
  message: ChatMessage
  /** Of what the person said, while it has no answer. */
  waiting: Waiting | null
}

/**
 * What to show: what the API knows, and what this phone is sending or could not send.
 * `sent`: the oldest first, once each.
 */
export function linesOf(known: ChatMessage[], sent: (Sent & { at: number; status: 'pending' | 'error' | 'done' })[], now: number): Line[] {
  const answered = new Set(known.map(({ replyTo }) => replyTo))
  const byId = new Map(sent.map((each) => [each.id, each]))
  const waiting = (id: string, at: number): Waiting | null => {
    if (answered.has(id)) return null
    const status = byId.get(id)?.status
    if (status === 'pending') return 'thinking'
    if (status === 'error') return 'failed'
    return now - at < ANSWER_MS ? 'thinking' : 'forgotten'
  }
  const ids = new Set(known.map(({ id }) => id))
  return [
    ...known.map((message) => ({ message, waiting: message.author === 'person' ? waiting(message.id, Date.parse(message.at)) : null })),
    // One that was sent well but is not there was deleted with the conversation.
    ...sent
      .filter(({ id, status }) => !ids.has(id) && status !== 'done')
      .map(({ id, text, at }) => ({
        message: { id, text, author: 'person' as const, at: new Date(at).toISOString(), replyTo: null, isErased: false, reply: null },
        waiting: waiting(id, at),
      })),
  ]
}

/** The date to come of a message, read as in the rest of the app. With several, null: which one it is, the assistant reads. */
export function onlyDateIn(text: string, language: string, now: Date): NoteDate | null {
  const found = findMentionedDate(text, language, now, now)
  if (!found || findMentionedDate(text.replace(found.words, ' '), language, now, now)) return null
  return { at: found.date.toISOString(), hasTime: found.hasTime }
}
