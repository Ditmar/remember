import { useRouter } from 'expo-router'
import { SettingRow } from '@/design-system'
import type { Deal } from '@/domain/company'
import { useTexts } from '@/ui/ServicesProvider'
import { useCompanyTexts } from './useCompanyTexts'

/** `inCustomer`: in the card of the customer, where the name is known. */
export function DealRow({ deal, inCustomer = false }: { deal: Deal; inCustomer?: boolean }) {
  const router = useRouter()
  const { deals: t } = useTexts().company
  const { total, day, number } = useCompanyTexts()
  const { id, status, customerName, lines, deliveryOn, paidAt } = deal
  const what = lines.map(({ quantity, description }) => `${number(quantity)} × ${description}`).join(', ')
  const about = [
    t.status[status], total(deal), !inCustomer && what,
    deliveryOn && status !== 'delivered' && status !== 'lost' && t.delivery(day(deliveryOn)),
    (status === 'agreed' || status === 'delivered') && (paidAt ? t.paid : t.unpaid),
  ]
  return (
    <SettingRow
      icon="document"
      title={inCustomer ? what : customerName}
      helper={about.filter(Boolean).join(' · ')}
      onPress={() => router.push({ pathname: '/company/deal/[id]', params: { id } })}
    />
  )
}
