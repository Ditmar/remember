import { usePathname } from 'expo-router'
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react'
import type { SnackbarProps } from '@/design-system'

const SECONDS = 6

interface Shown extends SnackbarProps {
  id: number
  /** The screen that shows it. Until it is known, the message waits for the next screen. */
  path: string | null
}

type Show = (message: SnackbarProps, options?: { onNextScreen?: boolean }) => void

const SnackbarContext = createContext<{ shown: Shown | null; show: Show; hide: () => void } | null>(null)

/** One message at a time. It goes away with a new one, on leaving the screen or, without an action, after a while. */
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [shown, setShown] = useState<Shown | null>(null)
  const [lastPath, setLastPath] = useState(path)

  if (path !== lastPath) {
    setLastPath(path)
    setShown(shown?.path === null ? { ...shown, path } : null)
  }

  const show = useCallback<Show>(
    (message, { onNextScreen = false } = {}) =>
      setShown((previous) => ({ ...message, id: (previous?.id ?? 0) + 1, path: onNextScreen ? null : path })),
    [path],
  )
  const hide = useCallback(() => setShown(null), [])

  useEffect(() => {
    if (!shown || shown.action) return
    const timer = setTimeout(hide, SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [shown, hide])

  const value = useMemo(() => ({ shown, show, hide }), [shown, show, hide])
  return <SnackbarContext value={value}>{children}</SnackbarContext>
}

export function useSnackbar() {
  const value = use(SnackbarContext)
  if (!value) throw new Error('Wrap the app in <SnackbarProvider>.')
  return value
}
