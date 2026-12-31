import { type QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { DealStatus } from '@/domain/company'
import { useServices } from '@/ui/ServicesProvider'
import { useCurrentSpace } from '../spaces/queries'

const COMPANY = 'company'

/** The organization on screen. `id` is empty in any other space: then nothing is asked. */
export function useCompanySpace(): { id: string; isCompany: boolean } {
  const { space } = useCurrentSpace()
  return space?.kind === 'organization' ? { id: space.id, isCompany: true } : { id: '', isCompany: false }
}

function useCompanyQuery<T>(key: unknown[], ask: (space: string, signal: AbortSignal) => Promise<T>, enabled = true, space?: string) {
  const current = useCompanySpace().id
  const id = space ?? current
  return useQuery({ queryKey: [COMPANY, id, ...key], queryFn: ({ signal }) => ask(id, signal), enabled: enabled && id !== '' })
}

/** `space`: another one than the one on screen. The same below. */
export function useCompany(space?: string) {
  const { companies } = useServices()
  return useCompanyQuery(['self'], (space, signal) => companies.get(space, signal), true, space)
}
export function useProducts() {
  const { companies } = useServices()
  return useCompanyQuery(['products'], (space, signal) => companies.products(space, signal))
}
export function useCustomers(query: string) {
  const { companies } = useServices()
  const { id } = useCompanySpace()
  const found = useInfiniteQuery({
    queryKey: [COMPANY, id, 'customers', query],
    queryFn: ({ pageParam, signal }) => companies.customers(id, { query, cursor: pageParam }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: ({ next }) => next,
    enabled: id !== '',
  })
  return { ...found, items: found.data && [...new Map(found.data.pages.flatMap(({ items }) => items).map((one) => [one.id, one])).values()] }
}
export function useCustomer(customerId: string | undefined, space?: string) {
  const { companies } = useServices()
  return useCompanyQuery(['customer', customerId], (space, signal) => companies.customer(space, customerId!, signal), customerId !== undefined, space)
}
export function useMessages(customerId: string | undefined) {
  const { companies } = useServices()
  return useCompanyQuery(['messages', customerId], (space, signal) => companies.messages(space, customerId!, signal), customerId !== undefined)
}
export function useOrderIn(customerId: string | undefined, messageId: string | undefined) {
  const { companies } = useServices()
  return useCompanyQuery(['order', messageId], (space, signal) => companies.orderIn(space, customerId!, messageId!, signal), customerId !== undefined && messageId !== undefined)
}
export function useSimulation(customerId: string | undefined) {
  const { simulator } = useServices()
  return useCompanyQuery(['simulator', customerId], (space, signal) => simulator.see(space, customerId!, signal), customerId !== undefined)
}
export function useDeals(filter: { customerId?: string; statuses?: readonly DealStatus[] }) {
  const { companies } = useServices()
  return useCompanyQuery(['deals', filter], (space, signal) => companies.deals(space, filter, signal))
}
export function useDeal(dealId: string | undefined) {
  const { companies } = useServices()
  return useCompanyQuery(['deal', dealId], (space, signal) => companies.deal(space, dealId!, signal), dealId !== undefined)
}
export function useFollowUps() {
  const { companies } = useServices()
  return useCompanyQuery(['follow-ups'], (space, signal) => companies.followUps(space, signal))
}
export function useReport(from: string, to: string) {
  const { companies } = useServices()
  return useCompanyQuery(['report', from, to], (space, signal) => companies.report(space, from, to, signal))
}
/** The tasks that are about a customer. */
export function useCommitments(customerId: string) {
  const { memories } = useServices()
  return useCompanyQuery(['commitments', customerId], (space, signal) => memories.about(space, customerId, signal))
}

/** After any change: what needs attention and the report come from everything. */
export const refreshCompany = (client: QueryClient): Promise<void> => client.invalidateQueries({ queryKey: [COMPANY] })
