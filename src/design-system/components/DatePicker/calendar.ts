/** The weeks of a month, starting on `firstWeekday` (0 is Sunday). The days of other months are null. */
export function weeksOf(month: Date, firstWeekday = 0): (Date | null)[][] {
  const year = month.getFullYear()
  const index = month.getMonth()
  const before = (new Date(year, index, 1).getDay() - firstWeekday + 7) % 7
  const days = new Date(year, index + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((before + days) / 7) * 7 }, (_, cell) => {
    const day = cell - before + 1
    return day >= 1 && day <= days ? new Date(year, index, day) : null
  })
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1)
export const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months, 1)
export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
