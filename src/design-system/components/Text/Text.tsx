import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'
import type { ColorName, TextVariant } from '../../tokens'

export interface TextProps extends NativeTextProps {
  variant?: TextVariant
  color?: ColorName
  /** Marks the text as a heading, so that screen readers can jump to it. */
  heading?: 1 | 2 | 3
}

export function Text({ variant = 'body', color = 'text', heading, style, ...props }: TextProps) {
  const { colors, typography } = useTheme()
  return (
    <NativeText
      {...(heading && { role: 'heading', 'aria-level': heading })}
      {...props}
      style={[typography[variant], { color: colors[color] }, style]}
    />
  )
}
