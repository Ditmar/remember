import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Touchable } from '../../internal/Touchable'
import { useAnnouncement } from '../../internal/useAnnouncement'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { Text } from '../Text/Text'

export interface SnackbarProps {
  tone: 'success' | 'error' | 'warning'
  message: string
  /** Such as "Undo". Do not hide the message by itself while it has an action. */
  action?: { label: string; onPress: () => void }
}

const looks: Record<SnackbarProps['tone'], { icon: IconName; color: ColorName; background: ColorName }> = {
  success: { icon: 'check', color: 'success', background: 'successBg' },
  error: { icon: 'error', color: 'danger', background: 'dangerBg' },
  warning: { icon: 'warning', color: 'warning', background: 'warningBg' },
}

/** The result of what the person just did. The screen decides how long it stays. */
export function Snackbar({ tone, message, action }: SnackbarProps) {
  const styles = useStyles()
  const { colors } = useTheme()
  const { icon, color, background } = looks[tone]
  useAnnouncement(message)
  return (
    <View style={[styles.bar, { backgroundColor: colors[background] }]}>
      <View
        accessible
        role={tone === 'error' ? 'alert' : 'status'}
        aria-live={tone === 'error' ? 'assertive' : 'polite'}
        style={styles.message}
      >
        <Icon name={icon} color={color} />
        <Text variant="bodyStrong" color={color} style={styles.text}>
          {message}
        </Text>
      </View>
      {action && (
        <Touchable role="button" aria-label={action.label} onPress={action.onPress} style={styles.action}>
          <Text variant="label" style={styles.actionLabel}>
            {action.label}
          </Text>
        </Touchable>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ spacing, radii, sizes }) => ({
  bar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', borderRadius: radii.row },
  message: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[12], padding: spacing[16] },
  text: { flex: 1 },
  action: {
    minWidth: sizes.touch,
    minHeight: sizes.touch,
    marginRight: spacing[4],
    paddingHorizontal: spacing[12],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
  },
  actionLabel: { textDecorationLine: 'underline' },
}))
