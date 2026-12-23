import { useEffect, useState } from 'react'
import { Keyboard, Platform } from 'react-native'

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => Keyboard.isVisible())
  useEffect(() => {
    // iOS tells before the keyboard moves, so the screen changes together with it. Android only tells after.
    const when = Platform.OS === 'ios' ? 'Will' : 'Did'
    const subscriptions = [
      Keyboard.addListener(`keyboard${when}Show`, () => setOpen(true)),
      Keyboard.addListener(`keyboard${when}Hide`, () => setOpen(false)),
    ]
    return () => subscriptions.forEach((subscription) => subscription.remove())
  }, [])
  return open
}
