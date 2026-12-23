import type { Ref } from 'react'
import { Platform, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Spinner } from '../../internal/Spinner'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { Text } from '../Text/Text'

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger' | 'dangerText'

export interface ButtonProps {
  ref?: Ref<ViewInstance>
  /** Say what happens: "Save memory", not "OK". */
  label: string
  onPress: () => void
  variant?: ButtonVariant
  icon?: IconName
  disabled?: boolean
  /** Shows progress and ignores presses. */
  loading?: boolean
  /** When the label alone is not clear out of context. */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

const labelColor: Record<ButtonVariant, ColorName> = {
  primary: 'onPrimary',
  secondary: 'text',
  text: 'primary',
  danger: 'onPrimary',
  dangerText: 'danger',
}
// A pressed text button gets a tinted background, where these colours are easier to read.
const pressedLabelColor: Partial<Record<ButtonVariant, ColorName>> = {
  text: 'primaryOnTint',
  dangerText: 'dangerOnTint',
}

export function Button({
  ref,
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const styles = useStyles()
  const isText = variant === 'text' || variant === 'dangerText'
  return (
    <Touchable
      ref={ref}
      role="button"
      aria-label={accessibilityLabel ?? label}
      aria-busy={loading}
      aria-disabled={disabled || loading}
      // In a browser a disabled button loses the focus, so while loading it only ignores the presses.
      disabled={disabled || (loading && Platform.OS !== 'web')}
      onPress={loading ? undefined : onPress}
      style={[styles.base, !isText && styles[variant], disabled && !isText && styles.disabled, style]}
      pressedStyle={isText ? styles.pressedText : undefined}
    >
      {({ pressed }) => {
        const color = disabled ? 'onDisabled' : ((pressed && pressedLabelColor[variant]) || labelColor[variant])
        return (
          <>
            {loading ? <Spinner color={color} size={20} /> : icon && <Icon name={icon} color={color} size={20} />}
            <Text variant={isText ? 'label' : 'bodyStrong'} color={color} style={styles.label}>
              {label}
            </Text>
          </>
        )
      }}
    </Touchable>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes, elevation }) => ({
  base: {
    minHeight: sizes.button,
    borderRadius: radii.full,
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[8],
  },
  primary: { backgroundColor: colors.primary, ...elevation.subtle },
  secondary: { backgroundColor: colors.tint },
  danger: { backgroundColor: colors.danger, ...elevation.subtle },
  disabled: { backgroundColor: colors.disabledBg, boxShadow: 'none' },
  pressedText: { backgroundColor: colors.tint },
  label: { flexShrink: 1, textAlign: 'center' },
}))
