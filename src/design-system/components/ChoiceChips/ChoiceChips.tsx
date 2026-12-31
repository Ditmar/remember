import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

interface Common<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string
  options: readonly { value: T; label: string }[]
  disabled?: boolean
}
interface One<T extends string> extends Common<T> {
  /** Null while nothing is chosen. */
  value: T | null
  onChange: (value: T) => void
  values?: never
  onToggle?: never
}
interface Several<T extends string> extends Common<T> {
  values: readonly T[]
  onToggle: (value: T) => void
  value?: never
  onChange?: never
}
export type ChoiceChipsProps<T extends string> = One<T> | Several<T>

/** Any number of options that people wrote, such as their households or the people in one. They use as many lines as they need. */
export function ChoiceChips<T extends string>(props: ChoiceChipsProps<T>) {
  const { label, options, disabled = false } = props
  const styles = useStyles()
  const several = props.values !== undefined
  return (
    <View role={several ? 'group' : 'radiogroup'} aria-label={label} style={styles.group}>
      {options.map(({ value, label: name }) => {
        const selected = props.values ? props.values.includes(value) : props.value === value
        return (
          <Touchable
            key={value}
            role={several ? 'checkbox' : 'radio'}
            aria-label={name}
            aria-checked={selected}
            aria-disabled={disabled}
            disabled={disabled}
            onPress={() => (props.onToggle ? props.onToggle(value) : props.onChange(value))}
            style={[styles.chip, selected && styles.selected]}
          >
            {selected && <Icon name="check" size={18} color="primaryOnTint" />}
            <Text variant={selected ? 'label' : 'small'} color={selected ? 'primaryOnTint' : 'text'} style={styles.text}>
              {name}
            </Text>
          </Touchable>
        )
      })}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[8] },
  chip: {
    minHeight: sizes.touch,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingVertical: spacing[8],
    paddingHorizontal: spacing[12],
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: { backgroundColor: colors.tint, borderColor: colors.primary },
  text: { flexShrink: 1 },
}))
