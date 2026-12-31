import { useRouter } from 'expo-router'
import { SettingRow, Text } from '@/design-system'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useCustomer } from './queries'

/** The customer that a memory is about. Nothing for who can't see them. `opens`: to go to their card. */
export function AboutCustomer({ space, id, opens = false }: { space: string; id: string; opens?: boolean }) {
  const router = useRouter()
  const { currentSpace } = useServices()
  const { company: t } = useTexts()
  const { data } = useCustomer(id, space)
  if (!data) return null
  if (!opens) {
    return (
      <Text variant="small" color="muted">
        {t.about(data.name)}
      </Text>
    )
  }
  const open = () => {
    currentSpace.choose(space)
    router.push({ pathname: '/company/customer/[id]', params: { id } })
  }
  return <SettingRow icon="person" title={t.about(data.name)} helper={t.seeCustomer} onPress={open} />
}
