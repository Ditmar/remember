import { SettingRow, Text } from '@/design-system'
import { alertTime, type Due } from '@/domain/memory'
import type { RemindersStatus } from '@/reminders/reminders'
import type { Words } from '@/language/words/en'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useRemindersStatus } from './useRemindersStatus'

/** Under a date, says whether the phone will warn about it and, if the date has no time, when. */
export function ReminderHint({ due, now }: { due: Due; now: Date }) {
  const { reminders } = useServices()
  const status = useRemindersStatus()
  const { reminders: t, dates } = useTexts()
  const at = alertTime(due)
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
      {due.hasTime || !at ? t.hints[status] : dayHint(t.dayHints, status, dates.formatTime(at), at <= now)}
    </Text>
  )
}

function dayHint(words: Words['reminders']['dayHints'], status: Exclude<RemindersStatus, 'blocked'>, time: string, passed: boolean): string {
  if (status === 'off') return words.off
  return passed ? words.passed(time) : words[status](time)
}
