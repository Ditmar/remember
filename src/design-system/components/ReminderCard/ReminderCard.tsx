import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useLines } from '../../internal/largeText'
import { useCardStyles } from '../../internal/surfaces'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { Checkbox } from '../Checkbox/Checkbox'
import { Text } from '../Text/Text'

export type ReminderStatus = 'pending' | 'overdue' | 'completed'

export interface ReminderCardProps {
  text: string
  status: ReminderStatus
  /** The date, already written for the reader: "Today · 2:30 PM" or "No date". */
  when: string
  /** A pending one that is not for today, shown in a quieter colour. */
  later?: boolean
  onPress: () => void
  /** Adds the circle that marks it as done. Without it, the card shows an icon. */
  onCompletedChange?: (completed: boolean) => void
}

const looks: Record<ReminderStatus, { icon: IconName; color: ColorName; describe: (when: string) => string }> = {
  pending: { icon: 'clock', color: 'warning', describe: (when) => `${when} · Pending` },
  overdue: { icon: 'error', color: 'danger', describe: (when) => `Overdue · ${when}` },
  completed: { icon: 'check', color: 'success', describe: (when) => `Done · ${when}` },
}

export function ReminderCard({ text, status, when, later = false, onPress, onCompletedChange }: ReminderCardProps) {
  const card = useCardStyles()
  const styles = useStyles()
  const lines = useLines(3)
  const { icon, describe } = looks[status]
  const color = status === 'pending' && later ? 'muted' : looks[status].color
  return (
    <View style={[card.card, styles.row]}>
      {onCompletedChange && (
        <View style={styles.checkbox}>
          <Checkbox label={`Done: ${text}`} checked={status === 'completed'} onCheckedChange={onCompletedChange} />
        </View>
      )}
      <Touchable
        role="button"
        aria-label={`${text}. ${describe(when)}`}
        onPress={onPress}
        style={[styles.main, onCompletedChange ? styles.afterCheckbox : styles.alone]}
      >
        {!onCompletedChange && <Icon name={icon} color={color} />}
        <View style={styles.text}>
          <Text variant="bodyMedium" numberOfLines={lines}>
            {text}
          </Text>
          <Text variant="auxiliary" color={color}>
            {describe(when)}
          </Text>
        </View>
      </Touchable>
    </View>
  )
}

const useStyles = makeStyles(({ spacing, radii, sizes }) => ({
  row: { flexDirection: 'row' },
  checkbox: { paddingLeft: spacing[8], justifyContent: 'center' },
  main: {
    flex: 1,
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[12],
    paddingRight: spacing[16],
    borderRadius: radii.card,
  },
  alone: { paddingLeft: spacing[16] },
  afterCheckbox: { paddingLeft: spacing[4] },
  text: { flex: 1, gap: spacing[4] },
}))
