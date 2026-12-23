import type { Ref } from 'react'
import { Platform, TextInput, type TextInputInstance, type TextInputProps } from 'react-native'
import { useTheme } from '../theme/ThemeProvider'

export interface InputProps extends Omit<TextInputProps, 'editable' | 'placeholderTextColor'> {
  ref?: Ref<TextInputInstance>
  disabled?: boolean
  invalid?: boolean
}

/** A text input without a frame: whoever uses it draws the focus. */
export function Input({ disabled = false, invalid = false, style, ...props }: InputProps) {
  const { colors, scheme, typography } = useTheme()
  const { lineHeight, ...singleLine } = typography.body
  const onWeb = Platform.OS === 'web' && { 'aria-invalid': invalid, 'aria-disabled': disabled }
  return (
    <TextInput
      {...onWeb}
      {...props}
      editable={!disabled}
      keyboardAppearance={scheme}
      placeholderTextColor={disabled ? colors.onDisabled : colors.muted}
      selectionColor={colors.primary}
      style={[
        // iOS places single lines wrongly when they have a line height.
        singleLine,
        props.multiline ? { lineHeight } : { minHeight: lineHeight },
        { color: disabled ? colors.onDisabled : colors.text, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
        style,
      ]}
    />
  )
}
