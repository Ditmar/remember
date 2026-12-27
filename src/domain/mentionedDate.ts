import * as en from 'chrono-node/en'
import * as es from 'chrono-node/es'
import { addDays, atTime, withDay } from './dates'

/** A date that the person wrote in their words, such as "tomorrow at 3". */
export interface MentionedDate {
  /** The words, exactly as written: "mañana a las 3". */
  words: string
  date: Date
  /** False when only the day was written: the time is one that has not passed. */
  hasTime: boolean
}

type Result = ReturnType<typeof es.casual.parse>[number]

/** The hour each part of the day suggests, when no time was written. */
const partsOfDay: Record<string, number> = {
  mañana: 9,
  tarde: 15,
  noche: 20,
  morning: 9,
  afternoon: 15,
  evening: 19,
  night: 20,
}

const spanish = es.casual.clone()
// Chrono only sees "mañana" in it, a day too soon.
spanish.parsers.push({
  pattern: () => /(?<!\p{L})pasado\s+mañana(?!\p{L})/iu,
  extract({ reference }) {
    const day = addDays(reference.instant, 2)
    return { year: day.getFullYear(), month: day.getMonth() + 1, day: day.getDate() }
  },
})

// "el lunes 4": the number says the day; Chrono only reads "lunes". The next 4th, this month or the next.
spanish.parsers.push({
  pattern: () =>
    /(?<!\p{L})(?:lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)\s+(\d{1,2})(?!\d)(?!\s*(?:de\s+\p{L}|[/.:-]))/iu,
  extract({ reference }, match) {
    const wanted = Number(match[1])
    if (wanted < 1 || wanted > 31) return null
    const today = reference.instant
    for (let months = 0; months < 3; months++) {
      const day = new Date(today.getFullYear(), today.getMonth() + months, wanted)
      // A month without that day goes on to the next.
      if (day.getDate() === wanted && atTime(day, 23, 59) >= today) {
        return { year: day.getFullYear(), month: day.getMonth() + 1, day: wanted }
      }
    }
    return null
  },
})

const readers = { es: spanish, en: en.casual }

/**
 * The first date to come in a text, or null. `writtenAt` is when the words
 * were written: "tomorrow" in a memory from last week was a week ago. It is a
 * guess, so it is only ever offered to the person, never applied by itself.
 */
export function findMentionedDate(text: string, language: string, writtenAt: Date, now: Date): MentionedDate | null {
  const reader = readers[language.slice(0, 2) as keyof typeof readers]
  if (!reader) return null
  const results = reader.parse(text, writtenAt, { forwardDate: true }).filter((result) => !isPartOfDay(text, result))
  for (const [index, result] of results.entries()) {
    const found = read(text, result, now)
    if (!found) continue
    // "mañana tengo dentista a las 3": the day and its time, apart.
    const time = found.hasTime ? undefined : results.slice(index + 1).find(isOnlyTime)
    const timed = time && read(text, time, now)
    const date = timed ? atTime(found.date, timed.date.getHours(), timed.date.getMinutes()) : found.date
    if (date > now) return timed ? { words: found.words, date, hasTime: true } : found
  }
  return null
}

const isOnlyTime = ({ start }: Result) =>
  start.isCertain('hour') && !start.isCertain('day') && !start.isCertain('weekday')

/** The day a question asks about, such as "¿qué tengo que hacer el lunes 28?". */
export interface AskedDay {
  words: string
  /** The start of the day, on the phone. */
  from: Date
  /** The start of the next one. */
  to: Date
}

/** Unlike a date to come, it can also be one that has passed: "¿qué hice ayer?". */
export function findAskedDay(question: string, language: string, now: Date): AskedDay | null {
  const reader = readers[language.slice(0, 2) as keyof typeof readers]
  const result = reader
    ?.parse(question, now, { forwardDate: true })
    .find((found) => !isPartOfDay(question, found) && !isOnlyTime(found))
  if (!result) return null
  const from = atTime(result.start.date(), 0, 0)
  return { words: result.text, from, to: addDays(from, 1) }
}

/** "En la mañana" is the morning, not tomorrow. */
function isPartOfDay(text: string, { index, text: words }: Result): boolean {
  return /^mañana$/i.test(words) && /(?:^|\P{L})(?:la|esta|cada|una)\s+$/iu.test(text.slice(0, index))
}

function read(text: string, result: Result, now: Date): MentionedDate | null {
  const { start } = result
  const after = text.slice(result.index + result.text.length)
  // "mañana por la noche", "tomorrow in the evening"
  const part = /^\s*(?:(?:por|en|de|a)\s+la|in\s+the|at)\s+(mañana|tarde|noche|morning|afternoon|evening|night)(?!\p{L})/iu.exec(
    after,
  )
  const words = part ? `${result.text}${part[0]}` : result.text
  const day = start.date()
  // Or in what Chrono read: "hoy en la noche", "tomorrow morning".
  const inside = /(?:la\s+(mañana|tarde|noche)|(morning|afternoon|evening|night))$/iu.exec(result.text)
  const name = part?.[1] ?? inside?.[1] ?? inside?.[2] ?? (/tonight$/i.test(result.text) ? 'night' : undefined)
  const partHour = name ? partsOfDay[name.toLowerCase()] : undefined

  if (start.isCertain('hour')) {
    let hour = start.get('hour') ?? 0
    const minute = start.get('minute') ?? 0
    const afternoon = partHour !== undefined && partHour >= 12
    // "a las 3" is far more likely in the afternoon than at night.
    if (hour < 12 && (afternoon || (!start.isCertain('meridiem') && partHour === undefined && hour >= 1 && hour <= 7))) {
      hour += 12
    }
    return { words, date: atTime(day, hour, minute), hasTime: true }
  }
  if (partHour !== undefined) return { words, date: atTime(day, partHour, 0), hasTime: true }
  const startOfDay = atTime(day, 0, 0)
  if (startOfDay < atTime(now, 0, 0)) return null
  return { words, date: withDay(null, startOfDay, now), hasTime: false }
}
