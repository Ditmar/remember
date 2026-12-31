import { useRouter } from 'expo-router'
import { RowGroup, SettingRow } from '@/design-system'
import { canManage, type Space } from '@/domain/space'
import { useTexts } from '@/ui/ServicesProvider'
import { useCompany, useFollowUps } from './queries'

/** What a company has besides its memories. */
export function CompanyLinks({ space }: { space: Space }) {
  const router = useRouter()
  const { links: t } = useTexts().company
  const { data } = useFollowUps()
  const can = useCompany().data?.can ?? []
  return (
    <RowGroup>
      <SettingRow icon="bell" title={t.followUps} {...(data && { helper: t.followUpsHint(data.length) })} onPress={() => router.push('/company/follow-ups')} />
      <SettingRow icon="people" title={t.customers} helper={t.customersHint} onPress={() => router.push('/company/customers')} />
      <SettingRow icon="document" title={t.deals} helper={t.dealsHint} onPress={() => router.push('/company/deals')} />
      <SettingRow icon="item" title={t.products} helper={t.productsHint} onPress={() => router.push('/company/products')} />
      {can.includes('reports') && <SettingRow icon="calendar" title={t.report} helper={t.reportHint} onPress={() => router.push('/company/report')} />}
      <SettingRow icon="person" title={t.team} helper={space.name ?? ''} onPress={() => router.push({ pathname: '/household/[id]', params: { id: space.id } })} />
      {canManage(space) && <SettingRow icon="settings" title={t.settings} helper={t.settingsHint} onPress={() => router.push('/company/settings')} />}
    </RowGroup>
  )
}
