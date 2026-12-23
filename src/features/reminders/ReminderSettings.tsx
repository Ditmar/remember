import { SettingRow, Text } from '@/design-system'
import { useServices } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

export function ReminderSettings() {
  const { reminders } = useServices()
  const status = useRemindersStatus()
  if (status === 'unsupported') {
    return (
      <Text variant="small" color="muted">
        Reminders only work on your phone. Open Recuerda there to get them.
      </Text>
    )
  }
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
    <SettingRow
      icon="bell"
      title="Remind me"
      helper="A notification when it is time for something you have to do."
      value={status === 'on'}
      onValueChange={(on) => void reminders.turn(on)}
    />
  )
}
