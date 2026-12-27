import { type ReactNode, useRef, useState } from 'react'
import { Pressable, type TextInputInstance } from 'react-native'
import { Icon } from '../../icons/Icon'
import { Input } from '../../internal/Input'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'

export interface SearchFieldProps {
  value: string
  onChangeText: (value: string) => void
  onSubmit: () => void
  label?: string
  placeholder?: string
  clearLabel?: string
  autoFocus?: boolean
  /** Takes the place of the button that clears it. */
  action?: ReactNode
}

export function SearchField({
  value,
  onChangeText,
  onSubmit,
  label,
  placeholder,
  clearLabel,
  autoFocus = false,
  action,
}: SearchFieldProps) {
  const styles = useStyles()
  const words = useWords().search
  const input = useRef<TextInputInstance>(null)
  const [focused, setFocused] = useState(false)
  return (
    <Pressable
      accessible={false}
      focusable={false}
      tabIndex={-1}
      onPress={() => input.current?.focus()}
      style={[styles.frame, focused && styles.focused]}
    >
      <Icon name="search" color="primary" />
      <Input
        ref={input}
        role="searchbox"
        aria-label={label ?? words.label}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder ?? words.placeholder}
        autoFocus={autoFocus}
        enterKeyHint="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
      />
      {action}
      {!action && value !== '' && (
        <IconButton
          icon="close"
          color="muted"
          label={clearLabel ?? words.clear}
          onPress={() => {
            onChangeText('')
            input.current?.focus()
          }}
        />
      )}
    </Pressable>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  frame: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[4],
    paddingLeft: spacing[16],
    paddingRight: spacing[4],
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.muted,
  },
  focused: { borderColor: colors.focusRing, outlineWidth: 1, outlineStyle: 'solid', outlineColor: colors.focusRing },
  // Without a minimum width, the browser keeps its own and pushes the button out.
  input: { flex: 1, minWidth: 0, minHeight: 48 },
}))
