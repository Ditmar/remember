import type { Role } from '@/domain/space'
import { FakeCompanies } from './fakeCompanies'

export interface FakeSpace {
  id: string
  kind: 'household' | 'organization'
  name: string
  members: { email: string; role: Role; name: string | null; departmentId?: string | null }[]
  invitations: { id: string; email: string; role: Role; by: string; expiresAt: string }[]
}

interface Answer {
  status: number
  body?: unknown
}

const error = (status: number, code: string, message: string): Answer => ({ status, body: { error: { code, message } } })
const missing = error(404, 'not_found', "We couldn't find that space.")
export const userId = (email: string) => `user-${email}`

/** The households of the API in memory, with the rules that the app depends on. */
export class FakeSpaces {
  readonly all = new Map<string, FakeSpace>()
  readonly companies = new FakeCompanies()
  private count = 0

  /** One made on another device. The first person is the owner. */
  add(name: string, members: Record<string, Role>, kind: FakeSpace['kind'] = 'household'): FakeSpace {
    const id = `00000000-0000-4000-9000-${String(++this.count).padStart(12, '0')}`
    const space: FakeSpace = { id, kind, name, members: Object.entries(members).map(([email, role]) => ({ email, role, name: null })), invitations: [] }
    this.all.set(id, space)
    return space
  }

  invite(space: FakeSpace, email: string, by: string, role: Role = 'member') {
    const invitation = { id: `invitation-${++this.count}`, email, role, by, expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString() }
    space.invitations.push(invitation)
    return invitation
  }

  /** The one with that id, if the person is in it. */
  of(email: string, id: string | null | undefined): FakeSpace | undefined {
    const space = this.all.get(id ?? '')
    return space?.members.some((member) => member.email === email) ? space : undefined
  }

  answer(email: string, verified: boolean, method: string, path: string, body: Record<string, unknown>): Answer {
    const [, root, id = '', part, other = ''] = path.split('/').map(decodeURIComponent)
    if (root === 'invitations') return this.answerInvitations(email, verified, method, id, part, body)
    if (method === 'GET' && !id) {
      const mine = [...this.all.values()].filter((space) => this.of(email, space.id))
      return { status: 200, body: { items: [{ id: `personal-${email}`, kind: 'personal', name: null, role: 'owner' }, ...mine.map((space) => this.brief(email, space))] } }
    }
    if (method === 'POST' && !id) {
      if (!verified) return error(403, 'email_not_verified', 'Sign in with a code first.')
      const known = this.of(email, body.id as string)
      if (known) return { status: 200, body: this.brief(email, known) }
      const space: FakeSpace = { id: body.id as string, kind: body.kind as FakeSpace['kind'], name: body.name as string, members: [{ email, role: 'owner', name: body.memberName as string | null }], invitations: [] }
      this.all.set(space.id, space)
      return { status: 201, body: this.brief(email, space) }
    }
    const space = this.of(email, id)
    if (!space) return missing
    const mine = space.members.find((member) => member.email === email)!
    const isManager = mine.role === 'owner' || mine.role === 'admin'
    const company = space.kind === 'organization' && this.companies.answer({ space: id, email, role: mine.role }, method, path, body)
    if (company) return company
    if (part === 'members') {
      const member = space.members.find((one) => userId(one.email) === other)
      if (!member) return missing
      const isLastOwner = member.role === 'owner' && space.members.filter(({ role }) => role === 'owner').length === 1
      if (method === 'DELETE') {
        if (member !== mine && !isManager) return error(403, 'forbidden', 'You cannot.')
        if (isLastOwner && space.members.length > 1) return error(409, 'conflict', 'Make someone else an owner first.')
        space.members = space.members.filter((one) => one !== member)
        if (space.members.length === 0) this.all.delete(id)
        return { status: 204 }
      }
      if (body.role && isLastOwner && body.role !== 'owner') return error(409, 'conflict', 'Make someone else an owner first.')
      Object.assign(member, body)
      return { status: 200, body: this.full(email, space) }
    }
    if (part === 'invitations') {
      if (!isManager) return error(403, 'forbidden', 'You cannot.')
      if (method === 'DELETE') {
        space.invitations = space.invitations.filter((one) => one.id !== other)
        return { status: 204 }
      }
      if (space.members.some((member) => member.email === body.email)) return error(409, 'conflict', 'That person is already here.')
      const { by: _, ...invitation } = this.invite(space, body.email as string, email, body.role as Role)
      return { status: 201, body: invitation }
    }
    if (method === 'PATCH') space.name = body.name as string
    return { status: 200, body: this.full(email, space) }
  }

  private answerInvitations(email: string, verified: boolean, method: string, id: string, action: string | undefined, body: Record<string, unknown>): Answer {
    const mine = [...this.all.values()].flatMap((space) => space.invitations.filter((one) => one.email === email).map((invitation) => ({ space, invitation })))
    if (method === 'GET') {
      const items = verified ? mine.map(({ space, invitation: one }) => ({ id: one.id, spaceName: space.name, kind: space.kind, role: one.role, invitedBy: one.by, expiresAt: one.expiresAt })) : []
      return { status: 200, body: { items, verified } }
    }
    const found = mine.find(({ invitation }) => invitation.id === id)
    if (!found) return error(404, 'not_found', 'That invitation is no longer there.')
    found.space.invitations = found.space.invitations.filter((one) => one !== found.invitation)
    if (action === 'decline') return { status: 204 }
    found.space.members.push({ email, role: found.invitation.role, name: body.name as string | null })
    return { status: 200, body: this.brief(email, found.space) }
  }

  private brief(email: string, { id, kind, name, members }: FakeSpace) {
    return { id, kind, name, role: members.find((member) => member.email === email)?.role }
  }

  private full(email: string, space: FakeSpace) {
    return {
      ...this.brief(email, space),
      members: space.members.map((member) => ({ ...member, userId: userId(member.email), isYou: member.email === email })),
      invitations: space.invitations.map(({ by: _, ...one }) => one),
    }
  }
}
