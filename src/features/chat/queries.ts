import { type InfiniteData, type QueryClient, useInfiniteQuery, useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import * as Crypto from 'expo-crypto'
import { PAGE } from '@/api/chat'
import { type ChatMessage, hasAlertToCome, linesOf, type Sent } from '@/domain/chat'
import { hasCode } from '@/domain/errors'
import { useServices } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { refreshMemories } from '../memories/queries'
import { refreshSpaces } from '../spaces/queries'

const keys = {
  all: ['chat'] as const,
  of: (space: string | null) => ['chat', space] as const,
  saying: ['chat', 'say'] as const,
}

type Pages = InfiniteData<ChatMessage[], string | null>

/** The conversation of a space: what the API knows, and what this phone is still sending. */
export function useConversation(space: string | null) {
  const { chat } = useServices()
  const client = useQueryClient()
  const now = useNow()
  const sent = useSent(space)
  const linesIn = (data: Pages | undefined) => linesOf(messagesIn(data), sent, Date.now())
  const query = useInfiniteQuery({
    queryKey: keys.of(space),
    queryFn: ({ pageParam, signal }) => chat.list(space, pageParam, signal),
    initialPageParam: null as string | null,
    // The latest come first, and each page after it is an older one.
    getNextPageParam: (page) => (page.length < PAGE ? null : page[0]!.at),
    // Another phone, or this one before it was closed, asked for something that is not answered yet.
    refetchInterval: ({ state }) => (linesIn(state.data).some(({ message, waiting }) => waiting === 'thinking' && !isSending(client, message.id)) ? 3_000 : false),
  })
  const lines = linesOf(messagesIn(query.data), sent, now.getTime())
  return { ...query, lines, isThinking: lines.some(({ waiting }) => waiting === 'thinking') }
}

const isSending = (client: QueryClient, id: string): boolean =>
  client.getMutationCache().findAll({ mutationKey: keys.saying, status: 'pending' }).some(({ state }) => (state.variables as Sent).id === id)

/** What was said from this phone, the last try of each. It is kept although the screen is left, until it is sent or discarded. */
function useSent(space: string | null) {
  const tries = useMutationState({
    filters: { mutationKey: keys.saying },
    select: ({ state }) => ({ ...(state.variables as Sent), at: state.submittedAt, status: state.status, error: state.error }),
  })
  const latest = new Map(tries.filter((each) => each.space === space).map((each) => [each.id, each]))
  return [...latest.values()].map(({ status, ...each }) => ({ ...each, status: status === 'error' ? ('error' as const) : status === 'success' ? ('done' as const) : ('pending' as const) }))
}

export function useSay(space: string | null) {
  const { chat, reminders } = useServices()
  const client = useQueryClient()
  const sent = useSent(space)
  const { mutate } = useMutation({
    mutationKey: keys.saying,
    mutationFn: (message: Sent) => chat.say(message),
    gcTime: Infinity,
    // Although the person is in another space, or in another screen, by now.
    onSuccess: async (answer, { id, space, text }) => {
      if (answer) {
        await client.cancelQueries({ queryKey: keys.of(space) })
        const person: ChatMessage = { id, text, author: 'person', at: answer.at, replyTo: null, isErased: false, reply: null }
        client.setQueryData<Pages>(keys.of(space), (data) => withLast(data, person, answer))
      }
      void client.invalidateQueries({ queryKey: keys.of(space) })
      const actions = answer?.reply?.actions ?? []
      if (actions.length) void refreshMemories(client)
      // As when it is saved by hand: the phone only asks once.
      if (hasAlertToCome(actions, new Date())) void reminders.ask()
    },
    onError: (error, { space }) => {
      // Nobody knows if it arrived, or the person is no longer there.
      void client.invalidateQueries({ queryKey: keys.of(space) })
      if (space && hasCode(error, 'not_found')) void refreshSpaces(client)
    },
  })
  const forget = (id: string) => {
    const cache = client.getMutationCache()
    for (const mutation of cache.findAll({ mutationKey: keys.saying })) if ((mutation.state.variables as Sent).id === id) cache.remove(mutation)
  }
  return {
    say: (text: string) => mutate({ id: Crypto.randomUUID(), space, text }),
    /** The same message: if it did arrive, it is not done twice. */
    again({ id, text }: Pick<Sent, 'id' | 'text'>) {
      forget(id)
      mutate({ id, space, text })
    },
    discard: forget,
    problemOf: (id: string) => sent.find((each) => each.id === id)?.error ?? null,
  }
}

export function useClear(space: string | null) {
  const { chat } = useServices()
  const client = useQueryClient()
  return async () => {
    await chat.clear(space)
    const cache = client.getMutationCache()
    for (const mutation of cache.findAll({ mutationKey: keys.saying })) if ((mutation.state.variables as Sent).space === space) cache.remove(mutation)
    await client.cancelQueries({ queryKey: keys.of(space) })
    client.setQueryData<Pages>(keys.of(space), { pages: [[]], pageParams: [null] })
  }
}

/** Says yes or no to what the assistant proposed, and brings how it was left. */
export function usePress(space: string | null, action: string) {
  const { chat, reminders } = useServices()
  const client = useQueryClient()
  return async (button: string) => {
    await chat.press(Crypto.randomUUID(), space, button)
    await Promise.all([client.invalidateQueries({ queryKey: keys.of(space) }), refreshMemories(client)])
    const messages = messagesIn(client.getQueryData<Pages>(keys.of(space)))
    if (hasAlertToCome(messages.flatMap(({ reply }) => reply?.actions ?? []).filter(({ id }) => id === action), new Date())) void reminders.ask()
  }
}

const messagesIn = (data: Pages | undefined): ChatMessage[] => {
  // The pages can overlap if something was said between one and the next.
  const all = data?.pages.toReversed().flat() ?? []
  return [...new Map(all.map((message) => [message.id, message])).values()]
}

function withLast(data: Pages | undefined, ...added: ChatMessage[]): Pages | undefined {
  if (!data) return data
  const [latest = [], ...older] = data.pages
  const isNew = ({ id }: ChatMessage) => !data.pages.some((page) => page.some((message) => message.id === id))
  return { ...data, pages: [[...latest, ...added.filter(isNew)], ...older] }
}
