import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { useLargeText } from '../../internal/largeText'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface SegmentedControlProps<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Two or three options, one of them always chosen: Recent and Pending, or the theme. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) {
  const styles = useStyles()
  const stacked = useLargeText()
  return (
    <View role="radiogroup" aria-label={label} style={[styles.group, stacked && styles.stacked]}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Touchable
            key={option.value}
            role="radio"
            aria-label={option.label}
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            style={[styles.option, !stacked && styles.shared, selected && styles.selected]}
          >
            {selected && <Icon name="check" size={18} />}
            <Text variant={selected ? 'label' : 'small'} color={selected ? 'text' : 'muted'} style={styles.label}>
              {option.label}
            </Text>
          </Touchable>
        )
      })}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  group: {
    flexDirection: 'row',
    gap: spacing[4],
    padding: 3,
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stacked: { flexDirection: 'column' },
  shared: { flex: 1 },
  option: {
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[4],
    paddingVertical: spacing[8],
    paddingHorizontal: spacing[4],
    borderRadius: radii.control,
  },
  selected: { backgroundColor: colors.tint },
  label: { flexShrink: 1, textAlign: 'center' },
}))
