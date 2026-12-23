import type { StyleProp, ViewStyle } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'

export interface IconButtonProps {
  icon: IconName
  /** Required: an icon says nothing to a screen reader. */
  label: string
  onPress: () => void
  /** `solid` is for something that is happening now. */
  variant?: 'plain' | 'tinted' | 'surface' | 'solid'
  color?: ColorName
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}

const iconColors = { plain: 'primary', surface: 'primary', tinted: 'primaryOnTint', solid: 'onPrimary' } as const

export function IconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  color,
  disabled = false,
  style,
}: IconButtonProps) {
  const styles = useStyles()
  const iconColor = color ?? iconColors[variant]
  return (
    <Touchable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[styles.base, variant !== 'plain' && styles[variant], disabled && variant !== 'plain' && styles.disabled, style]}
    >
      <Icon name={icon} color={disabled ? 'onDisabled' : iconColor} />
    </Touchable>
  )
}

const useStyles = makeStyles(({ colors, radii, sizes }) => ({
  base: {
    width: sizes.touch,
    height: sizes.touch,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tinted: { backgroundColor: colors.tint },
  surface: { backgroundColor: colors.surface },
  solid: { backgroundColor: colors.primary },
  disabled: { backgroundColor: colors.disabledBg },
}))
