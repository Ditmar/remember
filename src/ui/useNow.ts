import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

const MINUTE = 60_000

/** The current time, up to date every minute and when the app comes back, so that "Today" is never yesterday. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      clearTimeout(timer)
      setNow(new Date())
      timer = setTimeout(update, MINUTE - (Date.now() % MINUTE) + 50)
    }
    timer = setTimeout(update, MINUTE - (Date.now() % MINUTE) + 50)
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && update())
    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [])
  return now
}
