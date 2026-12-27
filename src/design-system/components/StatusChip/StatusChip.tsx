import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { Text } from '../Text/Text'

export type Status = 'pending' | 'overdue' | 'completed' | 'scheduled'

const looks: Record<Status, { icon: IconName; color: ColorName; background: ColorName }> = {
  pending: { icon: 'clock', color: 'warning', background: 'warningBg' },
  overdue: { icon: 'error', color: 'danger', background: 'dangerBg' },
  completed: { icon: 'check', color: 'success', background: 'successBg' },
  scheduled: { icon: 'calendar', color: 'primaryOnTint', background: 'tint' },
}

/** Always an icon and a word: the colour only reinforces them. */
export function StatusChip({ status }: { status: Status }) {
  const styles = useStyles()
  const { colors } = useTheme()
  const label = useWords().status[status]
  const { icon, color, background } = looks[status]
  return (
    <View style={[styles.chip, { backgroundColor: colors[background] }]}>
      <Icon name={icon} color={color} size={20} />
      <Text variant="auxiliaryStrong" color={color} style={styles.text}>
        {label}
      </Text>
    </View>
  )
}

const useStyles = makeStyles(({ spacing, radii }) => ({
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingVertical: spacing[4],
    paddingLeft: spacing[8],
    paddingRight: spacing[12],
    borderRadius: radii.badge,
  },
  text: { flexShrink: 1 },
}))
