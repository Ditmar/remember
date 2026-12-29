import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { MemoryFilter, Page, SearchResults } from '@/api/memories'
import type { Memory } from '@/domain/memory'
import { MAX_ALERTS } from '@/reminders/alerts'
import { useServices } from '@/ui/ServicesProvider'

const keys = {
  lists: ['memories'] as const,
  list: (filter: MemoryFilter) => ['memories', filter] as const,
  one: (id: string) => ['memory', id] as const,
  dated: ['dated'] as const,
  searches: ['search'] as const,
  days: ['days'] as const,
  day: (from: Date, to: Date) => ['days', from.toISOString(), to.toISOString()] as const,
  search: (question: string) => ['search', question] as const,
}

export function useMemoryList(filter: MemoryFilter) {
  const { memories } = useServices()
  const query = useInfiniteQuery({
    queryKey: keys.list(filter),
    queryFn: ({ pageParam, signal }) => memories.list(filter, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
  })
  return { ...query, items: itemsOf(query.data), total: query.data?.pages[0]?.total ?? 0 }
}

export function useMemory(id: string, { latest = false } = {}) {
  const { memories } = useServices()
  const client = useQueryClient()
  return useQuery({
    queryKey: keys.one(id),
    queryFn: ({ signal }) => memories.get(id, signal),
    // What a list already brought is shown at once, while the latest arrives.
    initialData: () => findInLists(client, id),
    initialDataUpdatedAt: 0,
    refetchOnMount: latest ? 'always' : true,
  })
}

/** What the reminders need: everything pending with a date. */
export function useDatedMemories() {
  const { memories } = useServices()
  return useQuery({
    queryKey: keys.dated,
    queryFn: ({ signal }) => memories.listDated(MAX_ALERTS, signal),
    // Opening the app may be the only chance to learn about another device before the time comes.
    refetchOnWindowFocus: 'always',
  })
}

/** What there is on some days: to-dos, done or not, and memories that mention them. */
export function useDays({ from, to }: { from: Date; to: Date }) {
  const { memories } = useServices()
  return useQuery({
    queryKey: keys.day(from, to),
    queryFn: ({ signal }) => memories.onDays(from, to, signal),
  })
}

export function useSearch(question: string) {
  const { memories } = useServices()
  return useQuery({
    queryKey: keys.search(question),
    queryFn: ({ signal }) => memories.search(question, signal),
    enabled: question !== '',
    // What people ask is not kept for longer than needed.
    gcTime: 0,
  })
}

/** Call it with every memory that the API returns after a change. */
export async function rememberChange(client: QueryClient, memory: Memory): Promise<void> {
  // An older answer still on its way must not replace this one.
  await client.cancelQueries({ queryKey: keys.one(memory.id) })
  client.setQueryData(keys.one(memory.id), memory)
  await changeDated(client, (memories) => {
    const others = memories.filter(({ id }) => id !== memory.id)
    return memory.task?.dueAt && !memory.task.completedAt ? [...others, memory] : others
  })
  await refreshLists(client)
}

/** Asks for a memory again, when it is clear that it changed on another device. */
export const refreshMemory = (client: QueryClient, id: string): Promise<void> =>
  client.invalidateQueries({ queryKey: keys.one(id) })

export async function forgetMemory(client: QueryClient, id: string): Promise<void> {
  client.removeQueries({ queryKey: keys.one(id) })
  await changeDated(client, (memories) => memories.filter((memory) => memory.id !== id))
  await refreshLists(client)
}

/** The reminders change at once, even if the connection is lost right after. */
async function changeDated(client: QueryClient, change: (memories: Memory[]) => Memory[]): Promise<void> {
  await client.cancelQueries({ queryKey: keys.dated })
  client.setQueryData<Memory[]>(keys.dated, (memories) => memories && change(memories))
  // Nobody has to wait for this one.
  void client.invalidateQueries({ queryKey: keys.dated })
}

async function refreshLists(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.lists }),
    client.invalidateQueries({ queryKey: keys.searches }),
    client.invalidateQueries({ queryKey: keys.days }),
  ])
}

const itemsOf = (data: InfiniteData<Page> | undefined): Memory[] => {
  // A memory can appear twice if the list changed between one page and the next.
  const unique = new Map(data?.pages.flatMap((page) => page.items).map((memory) => [memory.id, memory]))
  return [...unique.values()]
}

function findInLists(client: QueryClient, id: string): Memory | undefined {
  const lists = client.getQueriesData<InfiniteData<Page>>({ queryKey: keys.lists })
  const searches = client.getQueriesData<SearchResults>({ queryKey: keys.searches })
  return [
    ...lists.flatMap(([, data]) => itemsOf(data)),
    ...searches.flatMap(([, data]) => data?.results.map((result) => result.memory) ?? []),
  ].find((memory) => memory.id === id)
}
