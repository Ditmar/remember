import { Animated, View } from 'react-native'
import { useLoop } from '../../internal/motion'
import { useCardStyles } from '../../internal/surfaces'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'

export interface SkeletonProps {
  /** How many cards to draw. */
  count?: number
  label?: string
}

/** The shape of the list while it loads. For a search, use a `loading` Notice. */
export function Skeleton({ count = 3, label }: SkeletonProps) {
  const card = useCardStyles()
  const styles = useStyles()
  const words = useWords()
  const pulse = useLoop(800, { backAndForth: true })
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] })
  return (
    <View accessible role="progressbar" aria-label={label ?? words.loading} aria-busy style={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[card.card, styles.card]}>
          <Animated.View style={[styles.line, { width: index % 2 ? '65%' : '84%', opacity }]} />
          <Animated.View style={[styles.line, styles.short, { opacity }]} />
        </View>
      ))}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  list: { gap: spacing[12] },
  card: { gap: spacing[12], padding: spacing[16], boxShadow: 'none' },
  line: { height: 16, borderRadius: radii.badge, backgroundColor: colors.disabledBg },
  short: { height: 12, width: '35%' },
}))
