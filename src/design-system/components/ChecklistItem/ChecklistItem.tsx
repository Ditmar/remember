import { type Ref, useState } from 'react'
import { type TextInputInstance, View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { CheckMark } from '../../internal/CheckMark'
import { Input } from '../../internal/Input'
import { Touchable } from '../../internal/Touchable'
import { useAnnouncement } from '../../internal/useAnnouncement'
import { makeStyles } from '../../theme/ThemeProvider'
import { Checkbox } from '../Checkbox/Checkbox'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export interface ChecklistItemProps {
  text: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** One thing of a list, to check off. The whole row can be pressed. */
export function ChecklistItem({ text, checked, onCheckedChange }: ChecklistItemProps) {
  const styles = useStyles()
  return (
    <Touchable
      role="checkbox"
      aria-label={text}
      aria-checked={checked}
      onPress={() => onCheckedChange(!checked)}
      style={styles.item}
    >
      <CheckMark checked={checked} />
      <Text color={checked ? 'muted' : 'text'} style={[styles.text, checked && styles.done]}>
        {text}
      </Text>
    </Touchable>
  )
}

export interface ChecklistItemFieldProps {
  ref?: Ref<TextInputInstance>
  /** What the field is: "Item 2". */
  label: string
  placeholder?: string
  value: string
  onChangeText: (text: string) => void
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** "Done: milk". */
  checkLabel: string
  onRemove: () => void
  /** "Remove milk". */
  removeLabel: string
  /** The return key: usually, to write the next one. */
  onSubmit?: () => void
  error?: string | undefined
  disabled?: boolean
  autoFocus?: boolean
}

/** One thing of a list while it is written: it can be corrected, checked off and removed. */
export function ChecklistItemField({
  ref,
  label,
  placeholder,
  value,
  onChangeText,
  checked,
  onCheckedChange,
  checkLabel,
  onRemove,
  removeLabel,
  onSubmit,
  error,
  disabled = false,
  autoFocus = false,
}: ChecklistItemFieldProps) {
  const styles = useStyles()
  const [focused, setFocused] = useState(false)
  useAnnouncement(error)
  return (
    <View>
      <View
        style={[
          styles.field,
          focused && styles.focused,
          error !== undefined && styles.wrong,
          disabled && styles.disabled,
        ]}
      >
        <Checkbox label={checkLabel} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
        <Input
          ref={ref}
          aria-label={label}
          accessibilityHint={error}
          placeholder={placeholder}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          submitBehavior="submit"
          returnKeyType="next"
          autoCapitalize="none"
          autoFocus={autoFocus}
          invalid={error !== undefined}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        <IconButton icon="close" color="muted" label={removeLabel} onPress={onRemove} disabled={disabled} />
      </View>
      {error !== undefined && (
        <View accessible role="alert" aria-live="polite" style={styles.message}>
          <Icon name="error" color="danger" size={18} />
          <Text variant="auxiliary" color="danger" style={styles.text}>
            {error}
          </Text>
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  item: {
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[12],
    borderRadius: radii.control,
  },
  text: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.muted,
  },
  // As in the other fields: a second pixel that does not move the content.
  focused: { borderColor: colors.focusRing, outlineWidth: 1, outlineStyle: 'solid', outlineColor: colors.focusRing },
  wrong: { borderColor: colors.danger, outlineWidth: 1, outlineStyle: 'solid', outlineColor: colors.danger },
  disabled: { backgroundColor: colors.disabledBg, borderColor: colors.border },
  input: { flex: 1, minWidth: 0, minHeight: sizes.touch },
  message: { flexDirection: 'row', gap: spacing[8], paddingTop: spacing[8] },
}))
