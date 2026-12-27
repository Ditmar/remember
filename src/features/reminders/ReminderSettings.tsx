import { SettingRow, Text } from '@/design-system'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

export function ReminderSettings() {
  const { reminders } = useServices()
  const status = useRemindersStatus()
  const { reminders: t } = useTexts()
  if (status === 'unsupported') {
    return (
      <Text variant="small" color="muted">
        {t.onlyPhone}
      </Text>
    )
  }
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
    <SettingRow
      icon="bell"
      title={t.remindMe}
      helper={t.remindMeHint}
      value={status === 'on'}
      onValueChange={(on) => void reminders.turn(on)}
    />
  )
}
