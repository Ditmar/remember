import type { ReactNode } from 'react'
import { useRouter } from 'expo-router'
import { AppHeader, EmptyState, ErrorState, Skeleton } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import type { Memory } from '@/domain/memory'
import { AppScreen } from '@/ui/AppScreen'
import { useGoBack } from '@/ui/useGoBack'
import { useMemory } from './queries'

interface LoadedMemoryProps {
  id: string
  title: string
  /** Asks for the version that is on the server now before showing anything. */
  latest?: boolean
  children: (memory: Memory) => ReactNode
}

/** Takes care of the wait and of what can go wrong while a memory loads. */
export function LoadedMemory({ id, title, latest = false, children }: LoadedMemoryProps) {
  const router = useRouter()
  const goBack = useGoBack('/memories')
  const { data, error, isFetchedAfterMount, isFetching, refetch } = useMemory(id, { latest })
  // An address with something that is not an id gets `invalid_input`.
  const missing = hasCode(error, 'not_found', 'invalid_input')
  if (data && !missing && (!latest || isFetchedAfterMount)) return children(data)
  return (
    <AppScreen header={<AppHeader variant="back" title={title} onBack={goBack} />}>
      {missing ? (
        <EmptyState
          title="This memory is not here"
          message="It may have been deleted on another device."
          action={{ label: 'See my memories', onPress: () => router.dismissTo('/memories') }}
        />
      ) : error ? (
        <ErrorState
          title="We could not load this memory"
          message={`${explain(error)} Your memory is safe.`}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <Skeleton count={1} label="Loading your memory" />
      )}
    </AppScreen>
  )
}
