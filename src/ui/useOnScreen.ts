import { useEffect, useRef } from 'react'

/** False once the person has left, so that a late answer does not take them somewhere else. */
export function useOnScreen() {
  const onScreen = useRef(true)
  useEffect(() => {
    onScreen.current = true
    return () => {
      onScreen.current = false
    }
  }, [])
  return onScreen
}
