import type { ChatAction, ChatMessage, ChatReply, Proposed } from '@/domain/chat'

type Answered = Partial<ChatReply> & { text: string }

export const proposed = (content: Partial<Proposed> & { text: string }): Proposed => ({ person: null, place: null, item: null, task: null, checklist: [], ...content })

/** The conversations of the API: each person has one in each space, and the same message is answered once. */
export class FakeChat {
  readonly conversations = new Map<string, ChatMessage[]>()
  /** What the assistant says to each message. Null: it is still thinking. */
  reply: (text: string) => Answered | null = (text) => ({ text: `You said: ${text}` })
  private count = 0

  constructor(private readonly now: () => string) {}

  /** One that waits for the person. */
  asks(proposal: ChatAction['proposal'], expiresAt = '2027-01-01T00:00:00.000Z'): ChatAction {
    const id = `action-${++this.count}`
    return { id, status: 'proposed', proposal, expiresAt, memory: null, buttons: [{ id: `accept:${id}`, choice: 'accept' }, { id: `reject:${id}`, choice: 'reject' }] }
  }

  add(key: string, message: Partial<ChatMessage> & { text: string }): ChatMessage {
    const added: ChatMessage = { id: `message-${++this.count}`, author: 'person', at: this.now(), replyTo: null, isErased: false, reply: null, ...message }
    this.conversations.set(key, [...(this.conversations.get(key) ?? []), added])
    return added
  }

  answer(key: string, method: string, path: string, body: Record<string, unknown>): { status: number; body?: unknown } {
    const messages = this.conversations.get(key) ?? []
    if (method === 'DELETE') {
      this.conversations.delete(key)
      return { status: 204 }
    }
    if (method === 'GET') {
      const query = new URLSearchParams(path.split('?')[1])
      const before = query.get('before')
      return { status: 200, body: { items: messages.filter(({ at }) => !before || at < before).slice(-Number(query.get('limit'))) } }
    }
    const content = body.content as { type: string; text: string; button: string }
    if (content.type === 'button') {
      const [choice, id] = content.button.split(':')
      const action = messages.flatMap(({ reply }) => reply?.actions ?? []).find((each) => each.id === id)!
      Object.assign(action, choice === 'accept' ? { status: 'done', memory: { id: 'saved', text: action.proposal!.after.text, due: null }, buttons: [] } : { status: 'cancelled', buttons: [] })
      return { status: 200, body: { status: 'answered', message: this.said(body.id as string, { text: 'Done.' }) } }
    }
    const id = body.id as string
    if (!messages.some((message) => message.id === id)) this.add(key, { id, text: content.text })
    const known = messages.find(({ replyTo }) => replyTo === id)
    const reply = known ? null : this.reply(content.text)
    if (!known && !reply) return { status: 202, body: { status: 'busy' } }
    return { status: 200, body: { status: 'answered', message: known ?? this.add(key, this.said(id, reply!)) } }
  }

  private said(replyTo: string, { text, kind = 'answer', sources = [], actions = [] }: Answered): ChatMessage {
    return { id: `message-${++this.count}`, author: 'assistant', text, at: this.now(), replyTo, isErased: false, reply: { kind, sources, actions } }
  }
}
