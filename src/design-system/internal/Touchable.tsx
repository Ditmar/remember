import { type ReactNode, type Ref, useState } from 'react'
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewInstance,
  type ViewStyle,
} from 'react-native'
import { useTheme } from '../theme/ThemeProvider'

export interface TouchableProps extends Omit<PressableProps, 'style' | 'children'> {
  ref?: Ref<ViewInstance>
  children: ReactNode | ((state: { pressed: boolean }) => ReactNode)
  style?: StyleProp<ViewStyle>
  /** Replaces the default pressed look, which darkens the whole shape. */
  pressedStyle?: StyleProp<ViewStyle>
}

/** The base of everything that can be pressed: pressed feedback and a visible keyboard focus. */
export function Touchable({ children, style, pressedStyle, onFocus, onBlur, ...props }: TouchableProps) {
  const { colors } = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <Pressable
      {...props}
      onFocus={(event) => {
        setFocused(isKeyboardFocus(event.target))
        onFocus?.(event)
      }}
      onBlur={(event) => {
        setFocused(false)
        onBlur?.(event)
      }}
      style={({ pressed }) => [
        style,
        pressed && pressedStyle,
        focused && { outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid', outlineColor: colors.focusRing },
      ]}
    >
      {({ pressed }) => (
        <>
          {pressed && !pressedStyle && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.pressedLayer, borderRadius: StyleSheet.flatten(style)?.borderRadius },
              ]}
            />
          )}
          {typeof children === 'function' ? children({ pressed }) : children}
        </>
      )}
    </Pressable>
  )
}

/** On the web a click also gives focus; the ring is only for people using the keyboard. */
function isKeyboardFocus(target: unknown): boolean {
  if (Platform.OS !== 'web') return true
  return (target as { matches?: (selector: string) => boolean }).matches?.(':focus-visible') ?? false
}
