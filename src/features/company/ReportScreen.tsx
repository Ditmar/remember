import { useState } from 'react'
import { SegmentedControl, Text } from '@/design-system'
import { dayOfDate, dealStatuses, type Sum } from '@/domain/company'
import { Loaded } from '@/ui/Loaded'
import { useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { Card, CompanyScreen, Muted, Title } from './CompanyScreen'
import { useReport } from './queries'
import { useCompanyTexts } from './useCompanyTexts'

const periods = ['month', 'last', 'year'] as const

function daysOf(period: (typeof periods)[number], now: Date): [Date, Date] {
  const [year, month] = [now.getFullYear(), now.getMonth()]
  if (period === 'year') return [new Date(year, 0, 1), new Date(year, 11, 31)]
  const first = period === 'last' ? month - 1 : month
  return [new Date(year, first, 1), new Date(year, first + 1, 0)]
}

export function ReportScreen() {
  const now = useNow()
  const { company, dates } = useTexts()
  const t = company.report
  const { money, person } = useCompanyTexts()
  const [period, setPeriod] = useState<(typeof periods)[number]>('month')
  const [from, to] = daysOf(period, now)
  const query = useReport(dayOfDate(from), dayOfDate(to))
  /** Each currency on its own: they are never added. */
  const show = (sums: Sum[]) => sums.map(({ total, currency, count }) => `${money(total, currency)} · ${t.orders(count)}`).join('\n') || t.nothing
  return (
    <CompanyScreen title={company.links.report}>
      <SegmentedControl label={t.period} options={periods.map((value) => ({ value, label: t[value] }))} value={period} onChange={setPeriod} />
      <Muted>{dates.formatDays(from, to, now)}</Muted>
      <Loaded query={query} failed={company.failed}>
        {({ sold, toCollect, created, bySeller, byProduct }) => (
          <>
            <Card>
              <Text variant="label">{t.sold}</Text>
              <Text variant="title">{show(sold)}</Text>
            </Card>
            <Card>
              <Text variant="label">{t.toCollect}</Text>
              <Text variant="title">{show(toCollect)}</Text>
            </Card>
            <Title>{t.created}</Title>
            <Card>
              {dealStatuses.map((status) => (
                <Text key={status}>{`${company.deals.status[status]}: ${created[status]}`}</Text>
              ))}
            </Card>
            {bySeller.length > 0 && <Title>{t.bySeller}</Title>}
            {bySeller.map(({ userId, sold: theirs }) => (
              <Card key={userId ?? ''}>
                <Text variant="label">{userId ? person(userId) : t.nobody}</Text>
                <Text variant="small">{show(theirs)}</Text>
              </Card>
            ))}
            {byProduct.length > 0 && <Title>{t.byProduct}</Title>}
            {byProduct.map(({ description, sold: theirs }, index) => (
              <Card key={index}>
                <Text variant="label">{description}</Text>
                <Text variant="small">{show(theirs)}</Text>
              </Card>
            ))}
          </>
        )}
      </Loaded>
    </CompanyScreen>
  )
}
