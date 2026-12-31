import { StyleSheet } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useTheme } from '../theme/ThemeProvider'
import type { ColorName } from '../tokens'
import { type IconName, type IconShape, shapes } from './paths'

export interface IconProps {
  name: IconName
  color?: ColorName
  size?: number
}

/** Always decorative: the control or text next to it says what it means. */
export function Icon({ name, color = 'text', size }: IconProps) {
  const { colors, sizes } = useTheme()
  const { d, stroke, fill, box = 24 }: IconShape = shapes[name]
  const side = size ?? sizes.icon
  return (
    <Svg width={side} height={side} viewBox={`0 0 ${box} ${box}`} fill="none" aria-hidden style={styles.icon}>
      {fill && <Path d={fill} fill={colors[color]} fillRule="evenodd" clipRule="evenodd" />}
      {d && <Path d={d} stroke={colors[color]} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  )
}

// Next to long text, the text gives way and not the icon.
const styles = StyleSheet.create({ icon: { flexShrink: 0 } })
