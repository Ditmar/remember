import { type ReactNode, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, type TextInputInstance, View } from 'react-native'
import { Field } from '../../internal/Field'
import { Input, type InputProps } from '../../internal/Input'

export interface TextFieldProps extends Omit<InputProps, 'multiline' | 'invalid' | 'aria-label'> {
  ref?: Ref<TextInputInstance>
  label: string
  helper?: string
  /** Says what is wrong and how to fix it. */
  error?: string
  /** A button next to the text, such as the microphone. */
  action?: ReactNode
}

export function TextField(props: TextFieldProps) {
  return <LabelledInput {...props} />
}

interface LabelledInputProps extends TextFieldProps {
  multiline?: boolean
}

/** Used by TextField and TextArea. */
export function LabelledInput({
  ref,
  label,
  helper,
  error,
  disabled = false,
  onFocus,
  onBlur,
  action,
  style,
  ...props
}: LabelledInputProps) {
  const input = useRef<TextInputInstance>(null)
  const [focused, setFocused] = useState(false)
  useImperativeHandle(ref, () => input.current as TextInputInstance, [])
  return (
    <Field
      label={label}
      helper={helper}
      error={error}
      focused={focused}
      disabled={disabled}
      onPressFrame={() => input.current?.focus()}
    >
      <View style={styles.row}>
        <Input
          ref={input}
          aria-label={label}
          accessibilityHint={error ?? helper}
          disabled={disabled}
          invalid={error !== undefined}
          onFocus={(event) => {
            setFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            onBlur?.(event)
          }}
          {...props}
          style={[styles.input, style]}
        />
        {action}
      </View>
    </Field>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  // Without a minimum width, the browser keeps its own and pushes the button out.
  input: { flex: 1, minWidth: 0 },
})
