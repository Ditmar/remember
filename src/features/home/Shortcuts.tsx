import { useRouter } from 'expo-router'
import { QuickAccess } from '@/design-system'
import type { SharedKind } from '@/domain/space'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useCurrentSpace } from '../spaces/queries'

/** The places that people go to the most. Home and company only while they are on. */
export function Shortcuts() {
  const router = useRouter()
  const { currentSpace } = useServices()
  const { home: t } = useTexts()
  const [households, companies] = [useFlag('households'), useFlag('companies')]
  const { space, shared } = useCurrentSpace()

  /** Shows the only one there is, or goes back to the personal space. Otherwise, opens the list to choose or start one. */
  const open = (kind: SharedKind) => {
    if (space?.kind === kind) return currentSpace.choose(null)
    const [first, another] = shared.filter((one) => one.kind === kind)
    if (first && !another) return currentSpace.choose(first.id)
    router.push('/households')
  }
  const list = (show: 'pending' | 'all') => router.navigate({ pathname: '/memories', params: { show } })

  return (
    <QuickAccess
      label={t.places}
      items={[
        ...(households ? [{ icon: 'homeFilled', label: t.household, selected: space?.kind === 'household', onPress: () => open('household') } as const] : []),
        ...(companies ? [{ icon: 'briefcase', label: t.company, selected: space?.kind === 'organization', onPress: () => open('organization') } as const] : []),
        { icon: 'bellFilled', label: t.pending, onPress: () => list('pending') },
        { icon: 'star', label: t.recent, onPress: () => list('all') },
      ]}
    />
  )
}
