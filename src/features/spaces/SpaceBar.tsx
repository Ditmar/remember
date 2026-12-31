import { useRouter } from 'expo-router'
import { ChoiceChips, SettingRow } from '@/design-system'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useCurrentSpace, useReceivedInvitations } from './queries'

const PERSONAL = 'personal'

/** Changes what the main screens show. Only for those who are in some household. */
export function SpaceBar() {
  const { currentSpace } = useServices()
  const { spaces: t } = useTexts()
  const { id, shared } = useCurrentSpace()
  if (shared.length === 0) return null
  return (
    <ChoiceChips
      label={t.show}
      options={[{ value: PERSONAL, label: t.personal }, ...shared.map((space) => ({ value: space.id, label: space.name ?? '' }))]}
      value={id ?? PERSONAL}
      onChange={(next) => currentSpace.choose(next === PERSONAL ? null : next)}
    />
  )
}

/** Someone wants to share with this person. */
export function InvitationNotice() {
  const router = useRouter()
  const { spaces: t } = useTexts()
  const { data } = useReceivedInvitations()
  if (!data?.items.length) return null
  return <SettingRow icon="people" title={t.invited(data.items.length)} helper={t.see} onPress={() => router.push('/households')} />
}
