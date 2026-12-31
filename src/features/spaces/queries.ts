import { type QueryClient, useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ASK } from '@/domain/draft'
import { canWrite, type Space } from '@/domain/space'
import { useFlag, useServices } from '@/ui/ServicesProvider'

const keys = {
  spaces: ['spaces'] as const,
  one: (id: string) => ['spaces', id] as const,
  received: ['invitations'] as const,
  house: ['house'] as const,
  things: (space: string | null) => ['house', 'things', space] as const,
  loans: (space: string | null) => ['house', 'loans', space] as const,
}

/** Whether there is anyone to share with, at home or at work. */
export function useSharing(): boolean {
  const [households, companies] = [useFlag('households'), useFlag('companies')]
  return households || companies
}

/** The personal one first. Nothing is asked while households are off. */
export function useSpaces() {
  const { spaces } = useServices()
  return useQuery({ queryKey: keys.spaces, queryFn: ({ signal }) => spaces.list(signal), enabled: useSharing() })
}

export function useHousehold(id: string | null) {
  const isOn = useSharing()
  const { spaces } = useServices()
  return useQuery({ queryKey: keys.one(id ?? ''), queryFn: ({ signal }) => spaces.get(id!, signal), enabled: isOn && id !== null })
}

export function useReceivedInvitations() {
  const { spaces } = useServices()
  return useQuery({
    queryKey: keys.received,
    queryFn: ({ signal }) => spaces.received(signal),
    enabled: useSharing(),
    refetchOnWindowFocus: 'always',
  })
}

/** Which space the lists show. One that the person is no longer in is as if it had not been chosen. */
export function useCurrentSpace(): { id: string | null; chosen: boolean; space: Space | undefined; shared: Space[] } {
  const { currentSpace } = useServices()
  const isOn = useSharing()
  const choice = useSyncExternalStore(currentSpace.subscribe, currentSpace.get, currentSpace.get)
  const { data } = useSpaces()
  const on = { personal: false, household: useFlag('households'), organization: useFlag('companies') }
  if (!isOn) return { id: null, chosen: true, space: undefined, shared: [] }
  const shared = data?.filter(({ kind }) => on[kind]) ?? []
  const space = shared.find(({ id }) => id === choice.id)
  const isGone = choice.id !== null && data !== undefined && !space
  return { id: isGone ? null : choice.id, chosen: choice.chosen && !isGone, space, shared }
}

/** Where a new memory starts: where the person is or, if nobody can tell, asking. */
export function useDestination(): string | null {
  const { id, chosen, space, shared } = useCurrentSpace()
  if (chosen) return space && !canWrite(space) ? null : id
  return shared.filter(canWrite).length > 1 ? ASK : null
}

export function useThings() {
  const { spaces } = useServices()
  const { id } = useCurrentSpace()
  return useQuery({ queryKey: keys.things(id), queryFn: ({ signal }) => spaces.things(id, signal) })
}

export function useLoans() {
  const { spaces } = useServices()
  const { id } = useCurrentSpace()
  return useQuery({ queryKey: keys.loans(id), queryFn: ({ signal }) => spaces.loans(id, signal) })
}

/** After any change of a memory. */
export const refreshHouse = (client: QueryClient): Promise<void> => client.invalidateQueries({ queryKey: keys.house })

/** Someone came in or out: also what is seen of each space. */
export async function refreshSpaces(client: QueryClient): Promise<void> {
  await Promise.all([keys.spaces, keys.received, keys.house, ['company'], ['memories'], ['search'], ['days'], ['dated'], ['memory']].map((queryKey) => client.invalidateQueries({ queryKey })))
}
