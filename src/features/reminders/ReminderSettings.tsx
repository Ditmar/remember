import { useSyncExternalStore } from 'react'
import { SettingRow, Text } from '@/design-system'
import { useFlag, useServices, useSessionState, useTexts } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

export function ReminderSettings() {
  const { reminders, serverAlerts } = useServices()
  const serverNotifications = useFlag('serverNotifications')
  const session = useSessionState()
  const showsContent = useSyncExternalStore(serverAlerts.subscribe, serverAlerts.getShowsContent, serverAlerts.getShowsContent)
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
    <>
      <SettingRow
        icon="bell"
        title={t.remindMe}
        helper={t.remindMeHint}
        value={status === 'on'}
        onValueChange={(on) => void reminders.turn(on)}
      />
      {status === 'on' && serverNotifications && session.status === 'signedIn' && (
        <SettingRow
          icon="bell"
          title={t.showContent}
          helper={t.showContentHint}
          value={showsContent}
          onValueChange={(on) => void serverAlerts.show(on, session.user.id)}
        />
      )}
    </>
  )
}
