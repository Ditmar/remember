import { focusManager, QueryClient } from '@tanstack/react-query'
import { AppState, Platform } from 'react-native'
import { isTemporary } from '@/domain/errors'

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failures, error) => failures < 1 && isTemporary(error),
        retryDelay: 1_000,
        // Without a connection it must fail and say so, not wait in silence.
        networkMode: 'always',
      },
      mutations: { networkMode: 'always' },
    },
  })
}

/** Browsers tell by themselves when the person comes back. */
export function followAppFocus(): () => void {
  if (Platform.OS === 'web') return () => {}
  const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'))
  return () => subscription.remove()
}
