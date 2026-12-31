import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useServices } from '@/ui/ServicesProvider'
import { useDatedMemories } from '../memories/queries'

/** Draws nothing. While someone is signed in, it keeps the reminders up to date, tells the API how to warn this phone, and opens the ones they press. */
export function ReminderSync({ owner }: { owner: string }) {
  const router = useRouter()
  const { reminders, serverAlerts, flags, language } = useServices()
  const { data } = useDatedMemories()

  useEffect(() => {
    if (data) reminders.update(owner, data)
  }, [reminders, owner, data])

  useEffect(
    () => reminders.onOpened((id) => router.navigate({ pathname: '/memory/[id]', params: { id } })),
    [reminders, router],
  )

  useEffect(() => {
    const sync = () => void serverAlerts.sync(owner)
    sync()
    // Also on coming back: the phone may have travelled.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync()
    })
    const others = [reminders.subscribe(sync), flags.subscribe(sync), language.subscribe(sync)]
    return () => {
      app.remove()
      for (const stop of others) stop()
    }
  }, [serverAlerts, reminders, flags, language, owner])
  return null
}
