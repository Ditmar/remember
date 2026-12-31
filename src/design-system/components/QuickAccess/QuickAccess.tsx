import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useLargeText } from '../../internal/largeText'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface QuickAccessProps {
  /** For screen readers. */
  label: string
  items: readonly {
    icon: IconName
    label: string
    onPress: () => void
    /** What the screen is showing now. */
    selected?: boolean
  }[]
}

/** Up to four places, always at hand. */
export function QuickAccess({ label, items }: QuickAccessProps) {
  const styles = useStyles()
  const wrapped = useLargeText()
  return (
    <View role="group" aria-label={label} style={[styles.bar, wrapped && styles.wrapped]}>
      {items.map(({ icon, label: name, onPress, selected = false }, index) => (
        <View key={name} style={[styles.place, wrapped && styles.half]}>
          {index > 0 && !wrapped && <View style={styles.divider} />}
          <Touchable
            role="button"
            aria-label={name}
            aria-selected={selected}
            onPress={onPress}
            style={[styles.button, selected && styles.selected]}
          >
            <Icon name={icon} size={22} color="primaryOnTint" />
            <Text variant="auxiliaryStrong" style={styles.label}>
              {name}
            </Text>
          </Touchable>
        </View>
      ))}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  wrapped: { flexWrap: 'wrap' },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  half: { flex: 0, flexGrow: 1, flexBasis: '50%' },
  divider: { width: 1, height: 35, backgroundColor: colors.border },
  button: {
    flex: 1,
    alignSelf: 'stretch',
    minHeight: 66,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[8],
    paddingVertical: spacing[8],
    paddingHorizontal: 2,
    borderRadius: radii.row,
  },
  selected: { backgroundColor: colors.tint },
  label: { textAlign: 'center' },
}))
