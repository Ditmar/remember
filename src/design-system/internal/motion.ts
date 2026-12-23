import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native'

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then((value) => active && setReduced(value))
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => {
      active = false
      subscription.remove()
    }
  }, [])
  return reduced
}

/** A value that goes from 0 to 1 again and again. It stays at 0 if the person prefers less motion. */
export function useLoop(duration: number, { backAndForth = false } = {}): Animated.Value {
  const [value] = useState(() => new Animated.Value(0))
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) return
    const go = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing: backAndForth ? Easing.inOut(Easing.ease) : Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    const loop = Animated.loop(backAndForth ? Animated.sequence([go(1), go(0)]) : go(1))
    loop.start()
    return () => {
      loop.stop()
      value.setValue(0)
    }
  }, [backAndForth, duration, reduced, value])
  return value
}
