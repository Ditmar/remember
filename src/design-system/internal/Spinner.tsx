import { Animated } from 'react-native'
import { Icon } from '../icons/Icon'
import type { ColorName } from '../tokens'
import { useLoop } from './motion'

export function Spinner({ color, size }: { color: ColorName; size: number }) {
  const turn = useLoop(900)
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Icon name="spinner" color={color} size={size} />
    </Animated.View>
  )
}
