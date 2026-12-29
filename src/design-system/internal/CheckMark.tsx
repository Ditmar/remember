import { View } from 'react-native'
import { Icon } from '../icons/Icon'
import { makeStyles, useTheme } from '../theme/ThemeProvider'
import type { ColorName } from '../tokens'

interface CheckMarkProps {
  checked: boolean
  disabled?: boolean
  /** Of the empty circle, to match what is next to it. */
  color?: ColorName
}

/** The circle of everything that can be checked off. Whoever uses it has the role and the name. */
export function CheckMark({ checked, disabled = false, color = 'muted' }: CheckMarkProps) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <View style={[styles.mark, { borderColor: colors[color] }, checked && styles.checked, disabled && styles.disabled, checked && disabled && styles.checkedDisabled]}>
      {checked && <Icon name="check" color={disabled ? 'onDisabled' : 'onPrimary'} size={18} />}
    </View>
  )
}

const useStyles = makeStyles(({ colors, radii }) => ({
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
