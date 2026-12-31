import type { ReactNode } from 'react'
import { EmptyState, ErrorState, type IconName, Skeleton } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import { useTexts } from './ServicesProvider'

interface LoadedProps<T> {
  query: { data: T | undefined; error: unknown; isFetching: boolean; refetch: () => unknown }
  failed: string
  /** When what is asked for is no longer there. */
  missing?: { icon: IconName; title: string; message: string; label: string; onPress: () => void }
  children: (data: T) => ReactNode
}

/** What was asked to the API, while it arrives and if it does not. */
export function Loaded<T>({ query: { data, error, isFetching, refetch }, failed, missing, children }: LoadedProps<T>) {
  const { errors, home } = useTexts()
  if (missing && hasCode(error, 'not_found', 'invalid_input')) {
    return <EmptyState icon={missing.icon} title={missing.title} message={missing.message} action={{ label: missing.label, onPress: missing.onPress }} />
  }
  if (data !== undefined) return children(data)
  if (error) return <ErrorState title={failed} message={`${explain(error, errors)} ${home.safe}`} onRetry={() => void refetch()} retrying={isFetching} />
  return <Skeleton />
}
