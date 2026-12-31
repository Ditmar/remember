import { useRouter } from 'expo-router'
import { EmptyState, type IconName, SettingRow } from '@/design-system'
import { type FollowUp, isDay } from '@/domain/company'
import { useTexts } from '@/ui/ServicesProvider'
import { Loaded } from '@/ui/Loaded'
import { CompanyScreen } from './CompanyScreen'
import { useFollowUps } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

const icons: Record<FollowUp['kind'], IconName> = { unanswered: 'note', delivery: 'item', payment: 'document', commitment: 'warning', quote: 'clock', silent: 'person' }

/** What needs someone. The app only says so: it never writes to a customer. */
export function FollowUpsScreen() {
  const router = useRouter()
  const { company: t } = useTexts()
  const { day, since } = useCompanyTexts()
  const query = useFollowUps()
  const open = ({ dealId, memoryId, customerId }: FollowUp) =>
    memoryId
      ? router.push({ pathname: '/memory/[id]', params: { id: memoryId } })
      : dealId
        ? router.push({ pathname: '/company/deal/[id]', params: { id: dealId } })
        : router.push({ pathname: '/company/customer/[id]', params: { id: customerId } })
  return (
    <CompanyScreen title={t.links.followUps}>
      <Loaded query={query} failed={t.failed}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState icon="check" title={t.followUps.none.title} message={t.followUps.none.message} />
          ) : (
            items.map((one) => (
              <SettingRow
                key={[one.kind, one.customerId, one.dealId, one.memoryId].join()}
                icon={icons[one.kind]}
                title={one.customerName}
                helper={[
                  t.followUps.kind[one.kind],
                  isDay(one.at) || one.kind === 'commitment' ? t.followUps.on(isDay(one.at) ? day(one.at) : since(one.at)) : t.followUps.since(since(one.at)),
                  one.late && t.followUps.late,
                ].filter(Boolean).join(' · ')}
                onPress={() => open(one)}
              />
            ))
          )
        }
      </Loaded>
    </CompanyScreen>
  )
}
