import { useCallback, useRef } from 'react'

/** Runs one thing after another, so that the last answer to arrive is also the latest. */
export function useInOrder() {
  const last = useRef<Promise<unknown>>(Promise.resolve())
  return useCallback(<T>(run: () => Promise<T>): Promise<T> => {
    const next = last.current.then(run)
    last.current = next.catch(() => {})
    return next
  }, [])
}
