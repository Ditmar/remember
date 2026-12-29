import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { useLargeText } from '../../internal/largeText'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import type { ColorName, TextVariant } from '../../tokens'
import { Text } from '../Text/Text'

export interface SegmentedControlProps<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** `large` changes what the whole screen shows; `small` goes beside a label. */
  size?: 'small' | 'medium' | 'large'
}

const looks: Record<'small' | 'medium' | 'large', { selected: TextVariant; other: TextVariant; color: ColorName }> = {
  small: { selected: 'auxiliaryStrong', other: 'auxiliaryStrong', color: 'primaryOnTint' },
  medium: { selected: 'label', other: 'small', color: 'text' },
  large: { selected: 'bodyStrong', other: 'bodyStrong', color: 'text' },
}

/** Two or three options, one of them always chosen: Recent and Pending, or the theme. */
export function SegmentedControl<T extends string>({ label, options, value, onChange, size = 'medium' }: SegmentedControlProps<T>) {
  const styles = useStyles()
  const stacked = useLargeText()
  const look = looks[size]
  return (
    <View role="radiogroup" aria-label={label} style={[styles.group, size !== 'medium' && styles[size], stacked && styles.stacked]}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Touchable
            key={option.value}
            role="radio"
            aria-label={option.label}
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            // The small one looks lower than what can be pressed.
            hitSlop={size === 'small' && !stacked ? { top: 9, bottom: 9 } : undefined}
            style={[
              styles.option,
              size === 'small' && styles.smallOption,
              size === 'large' && styles.largeOption,
              !stacked && styles.shared,
              selected && styles.selected,
            ]}
          >
            {selected && size === 'medium' && <Icon name="check" size={18} />}
            <Text
              variant={selected ? look.selected : look.other}
              color={selected ? look.color : 'muted'}
              style={styles.label}>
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
  small: { padding: 2, gap: 0, borderRadius: radii.control },
  large: { padding: 1 },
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
  smallOption: { minHeight: 30, paddingVertical: spacing[4], borderRadius: radii.badge },
  largeOption: { minHeight: sizes.button, borderRadius: radii.full },
  selected: { backgroundColor: colors.tint },
  label: { flexShrink: 1, textAlign: 'center' },
}))
