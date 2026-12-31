import { dateOfDay, daysText, type Rule } from '@/domain/repeat'
import { useTexts } from './ServicesProvider'

/** "de lunes a viernes, hasta el 30 mar" */
export function useRepeatText(): (rule: Rule, now: Date) => string {
  const { repeat: t, dates } = useTexts()
  return ({ days, until }, now) => t.text(daysText(days, t), dates.formatDay(dateOfDay(until), now))
}
