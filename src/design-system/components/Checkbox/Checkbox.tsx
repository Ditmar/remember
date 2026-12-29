import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { Touchable } from '../../internal/Touchable'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'

export interface CheckboxProps {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  /** Of the empty circle, to match what is next to it. */
  color?: ColorName
}

export function Checkbox({ label, checked, onCheckedChange, disabled = false, color = 'muted' }: CheckboxProps) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <Touchable
      role="checkbox"
      aria-label={label}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onCheckedChange(!checked)}
      style={styles.target}
    >
      <View style={[styles.mark, { borderColor: colors[color] }, checked && styles.checked, disabled && styles.disabled, checked && disabled && styles.checkedDisabled]}>
        {checked && <Icon name="check" color={disabled ? 'onDisabled' : 'onPrimary'} size={18} />}
      </View>
    </Touchable>
  )
}

const useStyles = makeStyles(({ colors, sizes, radii }) => ({
  target: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  disabled: { borderColor: colors.onDisabled, opacity: 0.5 },
  checkedDisabled: { backgroundColor: colors.disabledBg, borderColor: colors.disabledBg },
}))
