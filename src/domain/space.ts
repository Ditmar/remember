export type SpaceKind = 'personal' | 'household' | 'organization'
export type Role = 'owner' | 'admin' | 'manager' | 'supervisor' | 'member' | 'seller' | 'viewer'

/** Where memories are. */
export interface Space {
  id: string
  kind: SpaceKind
  /** Null for the personal one. */
  name: string | null
  /** What the person can do in it. */
  role: Role
}

export interface Member {
  userId: string
  email: string
  name: string | null
  role: Role
  isYou: boolean
  /** Only in an organization. */
  departmentId: string | null
}

export interface Invitation {
  id: string
  email: string
  role: Role
  expiresAt: string
}

/** A space with its people. */
export interface Household extends Space {
  members: Member[]
  invitations: Invitation[]
}

export interface ReceivedInvitation {
  id: string
  spaceName: string
  invitedBy: string | null
}

export const nameOf = ({ name, email }: Pick<Member, 'name' | 'email'>): string => name || email

/** The roles of a household, from the one that can do the most. */
export const householdRoles = ['owner', 'admin', 'member', 'viewer'] as const satisfies Role[]
export const rolesOf = (kind: SpaceKind): readonly Role[] =>
  kind === 'organization' ? ['owner', 'admin', 'manager', 'supervisor', 'member', 'seller', 'viewer'] : householdRoles

/** Those that are shared. */
export type SharedKind = Exclude<SpaceKind, 'personal'>

/** The same table as in the API, which is the one that decides: here it only hides what would not work. */
export const canWrite = ({ role }: Pick<Space, 'role'>): boolean => role !== 'viewer'
export const canManage = ({ role }: Pick<Space, 'role'>): boolean => role === 'owner' || role === 'admin'
/** An administrator only decides about those below. */
export const canChange = (mine: Role, theirs: Role): boolean =>
  mine === 'owner' || (mine === 'admin' && theirs !== 'owner' && theirs !== 'admin')

export type Visibility = 'space' | 'selected' | 'private'

/** Who sees a memory of a household, besides who wrote it. */
export interface Audience {
  visibility: Visibility
  /** Ids of members. Only with `selected`. */
  with: string[]
  /** From then on, only who wrote it. */
  until: string | null
}

export const EVERYONE: Audience = { visibility: 'space', with: [], until: null }

/** Where a memory is saved. `space` is null for the personal one. */
export interface Placement {
  space: string | null
  audience: Audience
}

export function isSamePlacement(a: Placement, b: Placement): boolean {
  if (a.space !== b.space) return false
  if (a.space === null) return true
  const [one, two] = [a.audience, b.audience]
  const people = (audience: Audience) => [...audience.with].sort().join()
  const time = ({ until }: Audience) => (until ? Date.parse(until) : null)
  return one.visibility === two.visibility && time(one) === time(two) && people(one) === people(two)
}
