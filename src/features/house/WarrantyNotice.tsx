import { Notice } from '@/design-system'
import { addDays } from '@/domain/dates'
import { dayOf, type Warranty } from '@/domain/facts'
import { useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'

export function WarrantyNotice({ warranty }: { warranty: Warranty }) {
  const { title, unsure, hasEnded } = useWarrantyWords(warranty)
  return <Notice tone={hasEnded || !warranty.until ? 'info' : 'success'} icon="clock" title={title} {...(unsure && { message: unsure })} />
}

/** Until when it is covered, or what is missing to know it. */
export function useWarrantyWords({ until, certain }: Warranty) {
  const now = useNow()
  const { house, dates } = useTexts()
  const t = house.warranty
  if (!until) return { title: t.missing, unsure: undefined, hasEnded: false }
  const day = dayOf(until)
  // It still covers its last day.
  const hasEnded = addDays(day, 1) <= now
  return { title: (hasEnded ? t.ended : t.until)(dates.formatLongDay(day)), unsure: certain ? undefined : t.unsure, hasEnded }
}
