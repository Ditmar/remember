import { useSyncExternalStore } from 'react'
import type { RemindersStatus } from '@/reminders/reminders'
import { useServices } from '@/ui/ServicesProvider'

export function useRemindersStatus(): RemindersStatus {
  const { reminders } = useServices()
  return useSyncExternalStore(reminders.subscribe, reminders.getStatus, reminders.getStatus)
}
