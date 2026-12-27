import { SettingRow, Text } from '@/design-system'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

/** Under a date, says whether the phone will warn about it. */
export function ReminderHint() {
  const { reminders } = useServices()
  const status = useRemindersStatus()
  const { reminders: t } = useTexts()
  if (status === 'blocked') {
    return (
      <SettingRow
        icon="bell"
        title={t.blocked.title}
        helper={t.blocked.message}
        onPress={reminders.openSettings}
      />
    )
  }
  return (
    <Text variant="auxiliary" color="muted">
      {t.hints[status]}
    </Text>
  )
}
