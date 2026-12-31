import type { Order } from '@/domain/company'
import { dateOfDay, showMoney, showNumber } from '@/domain/company'
import { nameOf } from '@/domain/space'
import { useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useHousehold } from '../spaces/queries'
import { useCompanySpace } from './queries'

/** How amounts, days and people of the company are written. */
export function useCompanyTexts() {
  const now = useNow()
  const { company: t, dates, spaces } = useTexts()
  const { id } = useCompanySpace()
  const members = useHousehold(id || null).data?.members
  const money = (amount: string, currency: string) => showMoney(amount, currency, t.decimal)
  return {
    money,
    number: (amount: string) => showNumber(amount, t.decimal),
    total: ({ total, currency }: Pick<Order, 'total' | 'currency'>) => (total === null ? t.deals.noTotal : money(total, currency)),
    /** A day of the company: "Jan 8". */
    day: (day: string) => dates.formatDay(dateOfDay(day), now),
    /** When something happened: "Jan 8 · 6:20 PM". */
    time: (at: string) => dates.formatSaved(new Date(at), now),
    since: (at: string) => dates.formatDay(new Date(at), now),
    members: members ?? [],
    person(userId: string | null): string {
      const found = members?.find((member) => member.userId === userId)
      return found ? nameOf(found) : members ? spaces.someone : ''
    },
  }
}
