import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Spinner } from '../../internal/Spinner'
import { useAnnouncement } from '../../internal/useAnnouncement'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { Text } from '../Text/Text'

export type NoticeTone = 'info' | 'loading' | 'success' | 'warning' | 'error'

export interface NoticeProps {
  tone: NoticeTone
  title: string
  message?: string
  /** Only for `info`. */
  icon?: IconName
}

const looks: Record<NoticeTone, { icon?: IconName; color: ColorName; title: ColorName; background: ColorName }> = {
  info: { color: 'primaryOnTint', title: 'text', background: 'tint' },
  loading: { color: 'primaryOnTint', title: 'text', background: 'tint' },
  success: { icon: 'check', color: 'success', title: 'success', background: 'successBg' },
  warning: { icon: 'warning', color: 'warning', title: 'warning', background: 'warningBg' },
  error: { icon: 'error', color: 'danger', title: 'danger', background: 'dangerBg' },
}

/** A message that is part of the screen. Screen readers announce it, except `info`. */
export function Notice({ tone, title, message, icon }: NoticeProps) {
  const styles = useStyles()
  const { colors } = useTheme()
  const look = looks[tone]
  const name = look.icon ?? icon
  useAnnouncement(tone === 'info' ? undefined : [title, message].filter(Boolean).join('. '))
  return (
    <View
      accessible
      {...(tone !== 'info' && {
        role: tone === 'error' ? 'alert' : 'status',
        'aria-live': tone === 'error' ? 'assertive' : 'polite',
      })}
      aria-busy={tone === 'loading'}
      style={[styles.notice, { backgroundColor: colors[look.background] }]}
    >
      {tone === 'loading' ? <Spinner color={look.color} size={24} /> : name && <Icon name={name} color={look.color} />}
      <View style={styles.text}>
        <Text variant="bodyStrong" color={look.title}>
          {title}
        </Text>
        {message !== undefined && <Text variant="small">{message}</Text>}
      </View>
    </View>
  )
}

const useStyles = makeStyles(({ spacing, radii }) => ({
  notice: { flexDirection: 'row', gap: spacing[12], padding: spacing[16], borderRadius: radii.row },
  text: { flex: 1, gap: spacing[4] },
}))
