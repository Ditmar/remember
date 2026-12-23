import { SettingRow, Text } from '@/design-system'
import { useServices } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

const hints = {
  on: 'You will get a reminder on this phone at that time.',
  undecided: 'You will get a reminder on this phone at that time. When you save, your phone will ask if you allow it.',
  off: 'You will not get a reminder: they are turned off in Settings.',
  unsupported: 'To get a reminder at that time, open Recuerda on your phone.',
}

/** Under a date, says whether the phone will warn about it. */
export function ReminderHint() {
  const { reminders } = useServices()
  const status = useRemindersStatus()
  if (status === 'blocked') {
    return (
      <SettingRow
        icon="bell"
        title="Your phone is blocking reminders"
        helper="Tap to allow them in the settings of your phone."
        onPress={reminders.openSettings}
      />
    )
  }
  return (
    <Text variant="auxiliary" color="muted">
      {hints[status]}
    </Text>
  )
}
