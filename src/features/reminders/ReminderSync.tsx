import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { useServices } from '@/ui/ServicesProvider'
import { useDatedMemories } from '../memories/queries'

/** Draws nothing. While someone is signed in, it keeps the reminders up to date and opens the ones they press. */
export function ReminderSync({ owner }: { owner: string }) {
  const router = useRouter()
  const { reminders } = useServices()
  const { data } = useDatedMemories()

  useEffect(() => {
    if (data) reminders.update(owner, data)
  }, [reminders, owner, data])

  useEffect(
    () => reminders.onOpened((id) => router.navigate({ pathname: '/memory/[id]', params: { id } })),
    [reminders, router],
  )
  return null
}
