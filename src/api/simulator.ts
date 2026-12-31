import type { ProposedReply, Simulation, SimulatedMessage } from '@/domain/company'
import type { SendAsUser } from './memories'
import { list, nullable, number, oneOf, record, string } from './parse'

const deliveries = ['sent', 'delivered', 'read', 'failed'] as const

/** To try how it would be to talk with a customer. The API sends nothing to anyone. */
export class SimulatorApi {
  constructor(private readonly send: SendAsUser) {}

  see(space: string, customer: string, signal?: AbortSignal): Promise<Simulation> {
    return this.send({
      method: 'GET', path: at(space, customer), signal,
      parse: (body) => {
        const { items, openUntil, limits } = record(body)
        const { text, textWithButtons } = record(limits)
        return { messages: list(items, message), openUntil: nullable(openUntil, string), limits: { text: number(text), textWithButtons: number(textWithButtons) } }
      },
    })
  }

  /** As the customer. True if it had arrived already. `writtenAt`: if it arrives late. */
  receive(space: string, customer: string, said: { id: string; text: string }, writtenAt: Date | null): Promise<boolean> {
    return this.send({
      method: 'POST', path: at(space, customer, 'received'), body: { ...said, ...(writtenAt && { at: writtenAt.toISOString() }) },
      parse: (body) => record(body).isRepeated === true,
    })
  }

  /** As the company. */
  reply(space: string, customer: string, said: { id: string; text: string; buttons: string[] }): Promise<SimulatedMessage> {
    return this.send({ method: 'POST', path: at(space, customer, 'replies'), body: said, parse: message })
  }

  read(space: string, customer: string, messageId: string): Promise<SimulatedMessage> {
    return this.send({ method: 'POST', path: at(space, customer, 'deliveries'), body: { messageId, delivery: 'read' }, parse: message })
  }

  propose(space: string, customer: string, language: 'es' | 'en'): Promise<ProposedReply> {
    return this.send({
      method: 'POST', path: at(space, customer, 'proposal'), body: { language }, timeout: 30_000,
      parse: (body) => {
        const { text, buttons } = record(body)
        return { text: string(text), buttons: list(buttons, string) }
      },
    })
  }

  clear(space: string, customer: string): Promise<void> {
    return this.send({ method: 'DELETE', path: at(space, customer), parse: () => undefined })
  }
}

const at = (space: string, customer: string, ...parts: string[]) => `/spaces/${space}/customers/${customer}/simulator${parts.map((part) => `/${part}`).join('')}`

function message(value: unknown): SimulatedMessage {
  const { id, fromCustomer, text, at, delivery, buttons } = record(value)
  return { id: string(id), fromCustomer: fromCustomer === true, text: string(text), at: string(at), delivery: nullable(delivery, oneOf(...deliveries)), buttons: list(buttons, string) }
}
