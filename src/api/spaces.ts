import type { Warranty } from '@/domain/facts'
import type { Memory } from '@/domain/memory'
import type { Household, Invitation, Member, ReceivedInvitation, Role, SharedKind, Space } from '@/domain/space'
import type { SendAsUser } from './memories'
import { list, memory, nullable, oneOf, record, string, warranty } from './parse'

/** Something of the house, with all the memories that tell something of it. */
export interface Thing {
  /** Null if nobody said what it is. */
  name: string | null
  /** The newest first. There is always one. */
  memories: Memory[]
  warranty: Warranty | null
  /** Kinds of facts with several values, when only one can be right. */
  conflicts: string[]
}

interface Said {
  memoryId: string
  factId: string
  thing: string
  person: string | null
}
export interface OpenLoan extends Said {
  direction: 'lent' | 'borrowed'
  since: string
  certain: boolean
}
/** What only a person can say. */
export interface LoanQuestion extends Said {
  about: 'person' | 'loan' | 'not_found'
  options: string[]
}

export class SpacesApi {
  constructor(private readonly send: SendAsUser) {}

  /** The personal one first. */
  list(signal?: AbortSignal): Promise<Space[]> {
    return this.send({ method: 'GET', path: '/spaces', signal, parse: (body) => list(record(body).items, space) })
  }

  get(id: string, signal?: AbortSignal): Promise<Household> {
    return this.send({ method: 'GET', path: pathOf(id), signal, parse: household })
  }

  /** It can be tried again with the same id. */
  create(id: string, kind: SharedKind, name: string, memberName: string | null): Promise<Space> {
    return this.send({ method: 'POST', path: '/spaces', body: { id, kind, name, memberName }, parse: space })
  }

  rename(id: string, name: string): Promise<Household> {
    return this.send({ method: 'PATCH', path: pathOf(id), body: { name }, parse: household })
  }

  editMember(id: string, userId: string, changes: { role?: Role; name?: string | null; departmentId?: string | null }): Promise<Household> {
    return this.send({ method: 'PATCH', path: `${pathOf(id)}/members/${encodeURIComponent(userId)}`, body: changes, parse: household })
  }

  /** Also to leave. */
  removeMember(id: string, userId: string): Promise<void> {
    return this.send({ method: 'DELETE', path: `${pathOf(id)}/members/${encodeURIComponent(userId)}`, parse: () => undefined })
  }

  invite(id: string, email: string, role: Role): Promise<Invitation> {
    return this.send({ method: 'POST', path: `${pathOf(id)}/invitations`, body: { email, role }, parse: invitation })
  }

  uninvite(id: string, invitationId: string): Promise<void> {
    return this.send({ method: 'DELETE', path: `${pathOf(id)}/invitations/${encodeURIComponent(invitationId)}`, parse: () => undefined })
  }

  /** `verified`: false if nobody proved to own the email, so there can be some that are not shown. */
  received(signal?: AbortSignal): Promise<{ items: ReceivedInvitation[]; verified: boolean }> {
    return this.send({
      method: 'GET',
      path: '/invitations',
      signal,
      parse: (body) => {
        const { items, verified } = record(body)
        return {
          verified: verified === true,
          items: list(items, (value) => {
            const { id, spaceName, invitedBy } = record(value)
            return { id: string(id), spaceName: string(spaceName), invitedBy: nullable(invitedBy, string) }
          }),
        }
      },
    })
  }

  accept(id: string, name: string | null): Promise<Space> {
    return this.send({ method: 'POST', path: `/invitations/${encodeURIComponent(id)}/accept`, body: { name }, parse: space })
  }

  decline(id: string): Promise<void> {
    return this.send({ method: 'POST', path: `/invitations/${encodeURIComponent(id)}/decline`, parse: () => undefined })
  }

  things(spaceId: string | null, signal?: AbortSignal): Promise<Thing[]> {
    return this.send({
      method: 'GET',
      path: `/things${queryOf(spaceId)}`,
      signal,
      parse: (body) =>
        list(record(body).items, (value) => {
          const { name, memories, warranty: covered, conflicts } = record(value)
          return { name: nullable(name, string), memories: list(memories, memory), warranty: nullable(covered, warranty), conflicts: list(conflicts, string) }
        }),
    })
  }

  loans(spaceId: string | null, signal?: AbortSignal): Promise<{ open: OpenLoan[]; questions: LoanQuestion[] }> {
    return this.send({
      method: 'GET',
      path: `/loans${queryOf(spaceId)}`,
      signal,
      parse: (body) => {
        const { open, questions } = record(body)
        return {
          open: list(open, (value) => {
            const loan = record(value)
            return { ...said(loan), direction: oneOf('lent', 'borrowed')(loan.direction), since: string(loan.since), certain: loan.certain === true }
          }),
          questions: list(questions, (value) => {
            const question = record(value)
            return { ...said(question), about: oneOf('person', 'loan', 'not_found')(question.about), options: list(question.options, string) }
          }),
        }
      },
    })
  }
}

const pathOf = (id: string) => `/spaces/${encodeURIComponent(id)}`
const queryOf = (spaceId: string | null) => (spaceId ? `?${new URLSearchParams({ spaceId })}` : '')

const role = oneOf<Role>('owner', 'admin', 'manager', 'supervisor', 'member', 'seller', 'viewer')

function space(value: unknown): Space {
  const { id, kind, name, role: mine } = record(value)
  return { id: string(id), kind: oneOf('personal', 'household', 'organization')(kind), name: nullable(name, string), role: role(mine) }
}

function member(value: unknown): Member {
  const { userId, email, name, role: theirs, isYou, departmentId } = record(value)
  return { userId: string(userId), email: string(email), name: nullable(name, string), role: role(theirs), isYou: isYou === true, departmentId: nullable(departmentId ?? null, string) }
}

function invitation(value: unknown): Invitation {
  const { id, email, role: theirs, expiresAt } = record(value)
  return { id: string(id), email: string(email), role: role(theirs), expiresAt: string(expiresAt) }
}

const household = (value: unknown): Household => {
  const { members, invitations } = record(value)
  return { ...space(value), members: list(members, member), invitations: list(invitations, invitation) }
}

const said = ({ memoryId, factId, thing, person }: Record<string, unknown>): Said => ({
  memoryId: string(memoryId), factId: string(factId), thing: string(thing), person: nullable(person, string),
})
