import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'

export interface CheckboxProps {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
}

export function Checkbox({ label, checked, onCheckedChange, disabled = false }: CheckboxProps) {
  const styles = useStyles()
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
      <View style={[styles.mark, checked && styles.checked, disabled && styles.disabled, checked && disabled && styles.checkedDisabled]}>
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
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  disabled: { borderColor: colors.onDisabled, opacity: 0.5 },
  checkedDisabled: { backgroundColor: colors.disabledBg, borderColor: colors.disabledBg },
}))
