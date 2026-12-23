import { StyleSheet } from 'react-native'
import { LabelledInput, type TextFieldProps } from '../TextField/TextField'

export interface TextAreaProps extends TextFieldProps {
  /** Height of the writing area before it has to scroll or grow. */
  minHeight?: number
}

export function TextArea({ minHeight = 112, style, ...props }: TextAreaProps) {
  return <LabelledInput {...props} multiline style={[styles.input, { minHeight }, style]} />
}

const styles = StyleSheet.create({ input: { textAlignVertical: 'top' } })
