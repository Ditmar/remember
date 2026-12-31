import { useRouter } from 'expo-router'
import { RowGroup, SettingRow } from '@/design-system'
import type { Space } from '@/domain/space'
import { useFlag, useTexts } from '@/ui/ServicesProvider'

/** The other things that the space on screen has. `space`: undefined in the personal one. */
export function HouseLinks({ space }: { space: Space | undefined }) {
  const router = useRouter()
  const { house: t, spaces } = useTexts()
  const households = useFlag('households')
  const reads = useFlag('factReading')
  if (!households) return null
  return (
    <RowGroup>
      <SettingRow icon="item" title={t.things} helper={t.thingsHint} onPress={() => router.push('/things')} />
      {reads && <SettingRow icon="person" title={t.loans} helper={t.loansHint} onPress={() => router.push('/loans')} />}
      {space && <SettingRow icon="people" title={spaces.people} helper={space.name ?? ''} onPress={() => router.push({ pathname: '/household/[id]', params: { id: space.id } })} />}
    </RowGroup>
  )
}
