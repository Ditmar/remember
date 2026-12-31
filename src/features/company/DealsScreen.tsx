import { useRouter } from 'expo-router'
import { useState } from 'react'
import { EmptyState, SegmentedControl } from '@/design-system'
import type { DealStatus } from '@/domain/company'
import { useTexts } from '@/ui/ServicesProvider'
import { Loaded } from '@/ui/Loaded'
import { CompanyScreen } from './CompanyScreen'
import { DealRow } from './DealRow'
import { useDeals } from './queries'

const shown = { open: ['request', 'quoted', 'agreed'], closed: ['delivered', 'lost'], all: [] } as const satisfies Record<string, DealStatus[]>

export function DealsScreen() {
  const router = useRouter()
  const { company } = useTexts()
  const t = company.deals
  const [show, setShow] = useState<keyof typeof shown>('open')
  const query = useDeals({ statuses: shown[show] })
  return (
    <CompanyScreen title={company.links.deals}>
      <SegmentedControl label={t.show} options={(['open', 'closed', 'all'] as const).map((value) => ({ value, label: t[value] }))} value={show} onChange={setShow} />
      <Loaded query={query} failed={company.failed}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon="document" title={t.none.title} message={t.none.message} action={{ label: t.none.action, onPress: () => router.push('/company/customers') }} />
          ) : (
            items.map((deal) => <DealRow key={deal.id} deal={deal} />)
          )
        }
      </Loaded>
    </CompanyScreen>
  )
}
