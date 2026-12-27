import { type Ref, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, type TextInputInstance, View } from 'react-native'
import { Field } from '../../internal/Field'
import { Input } from '../../internal/Input'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface CodeFieldProps {
  ref?: Ref<TextInputInstance>
  /** Only digits, at most `length`. */
  value: string
  onChangeText: (code: string) => void
  /** Called once all the digits are in. */
  onComplete?: (code: string) => void
  length?: number
  label?: string
  helper?: string
  error?: string
  disabled?: boolean
  autoFocus?: boolean
}

/**
 * One real input, invisible, over the drawn digits. That is what lets the phone
 * fill in the code, and people paste it, as in any other field.
 */
export function CodeField({
  ref,
  value,
  onChangeText,
  onComplete,
  length = 6,
  label,
  helper,
  error,
  disabled = false,
  autoFocus = false,
}: CodeFieldProps) {
  const styles = useStyles()
  const words = useWords().code
  label ??= words.label
  helper ??= words.helper(length)
  const input = useRef<TextInputInstance>(null)
  const [focused, setFocused] = useState(false)
  useImperativeHandle(ref, () => input.current as TextInputInstance, [])

  // There is no maxLength: it would cut "482 163" before the space is removed.
  function change(text: string) {
    const code = text.replace(/\D/g, '').slice(0, length)
    if (code === value) return
    onChangeText(code)
    if (code.length === length) onComplete?.(code)
  }

  return (
    <Field
      label={label}
      helper={helper}
      error={error}
      focused={focused}
      disabled={disabled}
      onPressFrame={() => input.current?.focus()}
    >
      <View>
        <View style={styles.digits} aria-hidden>
          {Array.from({ length }, (_, index) => (
            <View
              key={index}
              style={[
                styles.digit,
                focused && index === Math.min(value.length, length - 1) && styles.current,
                error !== undefined && styles.wrong,
              ]}
            >
              <Text variant="title" color={disabled ? 'onDisabled' : 'text'} maxFontSizeMultiplier={1.4}>
                {value[index] ?? ' '}
              </Text>
            </View>
          ))}
        </View>
        <Input
          ref={input}
          aria-label={label}
          accessibilityHint={error ?? helper}
          value={value}
          onChangeText={change}
          disabled={disabled}
          invalid={error !== undefined}
          autoFocus={autoFocus}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          inputMode="numeric"
          caretHidden
          // A wrong code is replaced by just writing the next one.
          selectTextOnFocus={value.length === length}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
      </View>
    </Field>
  )
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  digits: { flexDirection: 'row', gap: spacing[8] },
  digit: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.muted,
  },
  current: { borderBottomColor: colors.focusRing },
  wrong: { borderBottomColor: colors.danger },
  input: { ...StyleSheet.absoluteFill, color: 'transparent', opacity: 0.02 },
}))
