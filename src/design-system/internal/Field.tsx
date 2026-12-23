import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '../components/Text/Text'
import { Icon } from '../icons/Icon'
import { makeStyles } from '../theme/ThemeProvider'
import { useAnnouncement } from './useAnnouncement'

interface FieldProps {
  label: string
  helper?: string | undefined
  error?: string | undefined
  focused: boolean
  disabled?: boolean
  onPressFrame: () => void
  children: ReactNode
}

/** The frame, label, help and error shared by the fields. */
export function Field({ label, helper, error, focused, disabled = false, onPressFrame, children }: FieldProps) {
  const styles = useStyles()
  useAnnouncement(error)
  return (
    <View style={styles.container}>
      {/* Pressing anywhere in the frame starts writing. The input is what assistive technology sees. */}
      <Pressable
        accessible={false}
        focusable={false}
        tabIndex={-1}
        disabled={disabled}
        onPress={onPressFrame}
        style={[
          styles.frame,
          focused && styles.focused,
          error !== undefined && styles.error,
          disabled && styles.disabled,
        ]}
      >
        <Text variant="label" color={disabled ? 'onDisabled' : 'muted'} aria-hidden>
          {label}
        </Text>
        {children}
      </Pressable>
      {error !== undefined ? (
        <View accessible role="alert" aria-live="polite" style={styles.message}>
          <Icon name="error" color="danger" size={18} />
          <Text variant="auxiliary" color="danger" style={styles.messageText}>
            {error}
          </Text>
        </View>
      ) : (
        helper !== undefined && (
          <Text variant="auxiliary" color="muted">
            {helper}
          </Text>
        )
      )}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, elevation }) => ({
  container: { gap: spacing[8] },
  frame: {
    backgroundColor: colors.surface,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.muted,
    paddingVertical: spacing[16],
    paddingHorizontal: spacing[20],
    gap: spacing[8],
    ...elevation.subtle,
  },
  // The outline adds a second pixel without moving the content.
  focused: { borderColor: colors.focusRing, outlineWidth: 1, outlineStyle: 'solid', outlineColor: colors.focusRing },
  error: { borderColor: colors.danger, outlineWidth: 1, outlineStyle: 'solid', outlineColor: colors.danger },
  disabled: { backgroundColor: colors.disabledBg, borderColor: colors.border, boxShadow: 'none' },
  message: { flexDirection: 'row', gap: spacing[8] },
  messageText: { flex: 1 },
}))
