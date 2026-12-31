import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useLargeText } from '../../internal/largeText'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface ActionTileProps {
  icon: IconName
  title: string
  helper: string
  onPress: () => void
  /** Only one on each screen: what people come to do. */
  main?: boolean
}

/** One of the two big things to do at the start. */
export function ActionTile({ icon, title, helper, onPress, main = false }: ActionTileProps) {
  const styles = useStyles()
  const stacked = useLargeText()
  return (
    <Touchable
      role="button"
      aria-label={`${title}. ${helper}`}
      onPress={onPress}
      style={[styles.tile, !stacked && styles.shared, main && styles.main]}
    >
      <View style={styles.icon}>
        <View style={[styles.iconBackground, main && styles.mainIconBackground]} />
        {/* In a view of its own: otherwise, in a browser, the background covers it. */}
        <View>
          <Icon name={icon} size={28} color={main ? 'onPrimary' : 'primaryOnTint'} />
        </View>
      </View>
      <View style={styles.row}>
        <Text
          variant="dialogTitle"
          color={main ? 'onPrimary' : 'text'}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.title}
        >
          {title}
        </Text>
        <View style={styles.arrow}>
          <Icon name="chevronBold" size={13} color="primaryOnTint" />
        </View>
      </View>
      <Text variant="auxiliary" color={main ? 'onPrimary' : 'muted'}>
        {helper}
      </Text>
    </Touchable>
  )
}

/** Side by side or, with very large text, one above the other. */
export function ActionTiles({ children }: { children: ReactNode }) {
  const styles = useStyles()
  const stacked = useLargeText()
  return <View style={[styles.tiles, stacked && styles.stacked]}>{children}</View>
}

const useStyles = makeStyles(({ scheme, colors, spacing, radii }) => ({
  tiles: { flexDirection: 'row', alignItems: 'stretch', gap: spacing[12] },
  stacked: { flexDirection: 'column' },
  shared: { flex: 1 },
  tile: {
    minHeight: 140,
    paddingVertical: 14,
    paddingHorizontal: spacing[12],
    borderRadius: radii.field,
    backgroundColor: colors.tint,
  },
  // In the dark that colour is almost white: too much for something this big.
  main: { backgroundColor: scheme === 'dark' ? colors.primary : colors.primaryOnTint },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginBottom: spacing[8] },
  iconBackground: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.note,
    backgroundColor: colors.surface,
  },
  mainIconBackground: { backgroundColor: colors.onPrimary, opacity: 0.19 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing[4] },
  title: { flex: 1 },
  arrow: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
}))
