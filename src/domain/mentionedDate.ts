import * as en from 'chrono-node/en'
import * as es from 'chrono-node/es'
import { addDays, atTime, endOfDay, isSameDay, withDay } from './dates'
import type { NoteDate } from './memory'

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

const dayParts = (day: Date) => ({ year: day.getFullYear(), month: day.getMonth() + 1, day: day.getDate() })

const spanish = es.casual.clone()
// Chrono only sees "mañana" in it, a day too soon.
spanish.parsers.push({
  pattern: () => /(?<!\p{L})pasado\s+mañana(?!\p{L})/iu,
  extract({ reference }) {
    return dayParts(addDays(reference.instant, 2))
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
        return dayParts(day)
      }
    }
    return null
  },
})

const spanishWeekdays = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const englishWeekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const smallNumbers = ['un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez']
const withoutAccents = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The last of those weekdays before today. */
function weekdayBefore(today: Date, weekday: number): Date {
  return addDays(today, -((today.getDay() - weekday + 7) % 7 || 7))
}

// Days that have passed. Chrono doesn't know some, and takes others, such as "hace 3 días", for days to come.
spanish.parsers.unshift(
  {
    pattern: () => /(?<!\p{L})(?:anteayer|antier|antes\s+de\s+ayer|anoche)(?!\p{L})/iu,
    extract: ({ reference }, match) => dayParts(addDays(reference.instant, /^anoche$/i.test(match[0]) ? -1 : -2)),
  },
  {
    pattern: () =>
      /(?<!\p{L})hace\s+(\d{1,3}|una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(d[ií]as?|semanas?)(?!\p{L})/iu,
    extract({ reference }, match) {
      const written = match[1]!.toLowerCase()
      const count = Number(written) || smallNumbers.indexOf(written.replace(/^una$/, 'un')) + 1
      return dayParts(addDays(reference.instant, -count * (/^s/i.test(match[2]!) ? 7 : 1)))
    },
  },
  {
    pattern: () => /(?<!\p{L})(lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)\s+pasado(?!\s+mañana|\p{L})/iu,
    extract: ({ reference }, match) =>
      dayParts(weekdayBefore(reference.instant, spanishWeekdays.indexOf(withoutAccents(match[1]!)))),
  },
)
const english = en.casual.clone()
english.parsers.unshift({
  pattern: () => /(?<!\p{L})last\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?!\p{L})/iu,
  extract: ({ reference }, match) =>
    dayParts(weekdayBefore(reference.instant, englishWeekdays.indexOf(match[1]!.toLowerCase()))),
})

const readers = { es: spanish, en: english }
type ReadLanguage = keyof typeof readers

const readLanguage = (language: string): ReadLanguage | null => {
  const code = language.slice(0, 2)
  return code === 'es' || code === 'en' ? code : null
}

/** The "a" of "le doy 200 a Ana" and "200 a day", which Chrono takes for "200 a.m.", two in the morning. */
const looseLetter = /(?<=\d\s+)[ap](?=\s+(?!las?\s+\d)\p{L})/giu

/**
 * "maniana", "manana" and, on an English keyboard, "man;ana" or "ma;ana" are
 * "mañana". A space takes the place of the letter that is left over, so that
 * every position is still the one of the original text.
 */
const readable = (text: string, language: ReadLanguage) => {
  const read = text.replace(looseLetter, '_')
  return language === 'es'
    ? read.replace(/(?<!\p{L})(m)a(?:n[i;]?|;)ana(?!\p{L})/giu, (word, m: string) => `${m}añana`.padEnd(word.length))
    : read
}

/** The words of `text` in a place of the readable one, whole: "maniana" has a letter more than what was read. */
function exactEnd(text: string, clean: string, end: number): number {
  return clean[end] === ' ' && text[end] !== undefined && /\p{L}/u.test(text[end]) ? end + 1 : end
}

function parse(text: string, language: ReadLanguage, at: Date): { clean: string; results: Result[] } {
  const clean = readable(text, language)
  const results = readers[language].parse(clean, at, { forwardDate: true })
  return { clean, results: results.filter((result) => !isPartOfDay(clean, result)) }
}

/**
 * The first date to come in a text, or null. `writtenAt` is when the words
 * were written: "tomorrow" in a memory from last week was a week ago. It is a
 * guess, so it is only ever offered to the person, never applied by itself.
 */
export function findMentionedDate(text: string, language: string, writtenAt: Date, now: Date): MentionedDate | null {
  const known = readLanguage(language)
  if (!known) return null
  const { clean, results } = parse(text, known, writtenAt)
  for (const [index, result] of results.entries()) {
    const found = read(clean, result, now)
    if (!found) continue
    const words = text.slice(result.index, exactEnd(text, clean, found.end))
    // "mañana tengo dentista a las 3": the day and its time, apart.
    const time = found.hasTime ? undefined : results.slice(index + 1).find(isOnlyTime)
    const timed = time && read(clean, time, now)
    const date = timed ? atTime(found.date, timed.date.getHours(), timed.date.getMinutes()) : found.date
    if (date > now) return { words, date, hasTime: found.hasTime || Boolean(timed) }
  }
  return null
}

const isOnlyTime = ({ start }: Result) =>
  start.isCertain('hour') && !start.isCertain('day') && !start.isCertain('weekday')

/**
 * The day that the words are about, to find them later by it: the first one to
 * come or, if there is none, the first that has passed. Unlike what is offered
 * to the person, nobody confirms it, so anything that is not clearly one day
 * gives null: only a time, a month, "los lunes".
 */
export function findNoteDate(text: string, language: string, writtenAt: Date): NoteDate | null {
  const known = readLanguage(language)
  if (!known) return null
  const { clean, results } = parse(text, known, writtenAt)
  const today = atTime(writtenAt, 0, 0)
  const days = results.flatMap((result, index) => {
    const day = dayOf(clean, result, writtenAt, known)
    return day ? [{ day, index, result }] : []
  })
  const chosen = days.find(({ day }) => day >= today) ?? days[0]
  if (!chosen) return null
  const { day, index, result } = chosen
  // Only a time that was written whole: "a las 3" or "por la tarde" are left for the person to read.
  const time = [result, ...results.slice(index + 1).filter(isOnlyTime)]
    .filter(({ start }) => start.isCertain('hour'))
    .map((each) => read(clean, each, today))
    .find((each) => each && !each.isGuess)
  const at = time ? atTime(day, time.date.getHours(), time.date.getMinutes()) : endOfDay(day)
  // The API only takes years of four digits, and these are the ones that make sense.
  if (at.getFullYear() < 1900 || at.getFullYear() > 2999) return null
  return { at: at.toISOString(), hasTime: Boolean(time) }
}

/**
 * The date of a memory whose text has changed. While the words of the date are
 * the same, so is the day: correcting something else in "mañana, doctor", from
 * two days ago, does not move it.
 */
export function noteDateAfterEdit(
  before: { text: string; createdAt: string; mentionedDate: NoteDate | null },
  text: string,
  language: string,
  writtenAt: Date,
): NoteDate | null {
  const saved = new Date(before.createdAt)
  const wordsOf = (each: string) => dayWords(each, language, saved).join('|')
  const sameWords = wordsOf(text) !== '' && wordsOf(text) === wordsOf(before.text)
  if (!sameWords) return findNoteDate(text, language, writtenAt)
  const found = findNoteDate(text, language, saved)
  if (!found || !before.mentionedDate) return found
  const [day, time] = [new Date(before.mentionedDate.at), new Date(found.at)]
  const at = found.hasTime ? atTime(day, time.getHours(), time.getMinutes()) : endOfDay(day)
  return { at: at.toISOString(), hasTime: found.hasTime }
}

/** What says the day in a text, without its time. */
function dayWords(text: string, language: string, at: Date): string[] {
  const known = readLanguage(language)
  if (!known) return []
  const { clean, results } = parse(text, known, at)
  return results
    .filter((result) => dayOf(clean, result, at, known))
    .map((result) => withoutAccents(result.text).replace(/\s+(?:a\s+las?|at)\s+\d.*$/, '').trim())
}

/** The day, or the days in a row, that a question asks about: "¿qué tengo que hacer el lunes 28?", "this week". */
export interface AskedDay {
  /** Exactly as written. */
  words: string
  /** The start of the first day, on the phone. */
  from: Date
  /** The start of the one after the last. */
  to: Date
  /** The question without the words of the date. Empty if it asks nothing else: "¿qué tengo que hacer?". */
  rest: string
}

/**
 * Unlike a date to come, it can also be one that has passed: "¿qué hice ayer?".
 * `firstWeekday`: 0 is Sunday.
 */
export function findAskedDay(question: string, language: string, now: Date, firstWeekday: number): AskedDay | null {
  const known = readLanguage(language)
  if (!known) return null
  const { clean, results } = parse(question, known, now)
  const period = findPeriod(clean, known, now, firstWeekday)
  if (period) {
    const { start, end, ...days } = period
    return { ...days, words: question.slice(start, end), rest: restOf(question, clean, [period], known) }
  }
  const days = results.flatMap((result) => {
    const from = dayOf(clean, result, now, known)
    if (!from) return []
    const last = result.end && (result.end.isCertain('day') || result.end.isCertain('weekday')) ? atTime(result.end.date(), 0, 0) : from
    return [{ result, from, to: addDays(last > from ? last : from, 1) }]
  })
  const [first, ...others] = days
  if (!first) return null
  // "hoy y mañana"
  const used = [first]
  for (const next of others) if (isSameDay(next.from, used.at(-1)!.to)) used.push(next)
  const { result, from } = first
  const words = question.slice(result.index, exactEnd(question, clean, result.index + result.text.length))
  const times = results.filter(isOnlyTime)
  const places = [...used.map((each) => each.result), ...times].map((each) => ({ start: each.index, end: withPart(clean, each).end }))
  return {
    words,
    from,
    to: used.at(-1)!.to,
    // With a day that is not shown, everything is searched.
    rest: used.length < days.length ? question : restOf(question, clean, places, known),
  }
}

const periods: Record<ReadLanguage, { week: RegExp; weekend: RegExp }> = {
  es: {
    week: /(?<!\p{L})(?:esta\s+semana|(?:pr[óo]xima|pasada)\s+semana|semana\s+(?:que\s+viene|pr[óo]xima|siguiente|entrante|pasada))(?!\p{L})/iu,
    weekend: /(?<!\p{L})(?:pr[óo]ximo\s+|pasado\s+)?(?:fin\s+de\s+semana|finde)(?:\s+(?:que\s+viene|pr[óo]ximo|pasado))?(?!\p{L})/iu,
  },
  en: {
    week: /(?<!\p{L})(?:this|next|coming|following|last|past)\s+week(?!\p{L})/iu,
    weekend: /(?<!\p{L})(?:(?:this|the|next|coming|last|past)\s+)?weekend(?!\p{L})/iu,
  },
}

/** Whole weeks, from the first day of the week of the phone, and weekends, from Saturday to Sunday. */
function findPeriod(text: string, language: ReadLanguage, now: Date, firstWeekday: number) {
  const { week, weekend } = periods[language]
  const today = atTime(now, 0, 0)
  const ofWeekend = weekend.exec(text)
  const match = ofWeekend ?? week.exec(text)
  if (!match) return null
  const words = match[0]
  const place = { start: match.index, end: match.index + words.length }
  const hasPassed = /pasad[ao]|last|past/i.test(words)
  if (!ofWeekend) {
    const weeks = hasPassed ? -1 : /^(?:esta|this)/i.test(words) ? 0 : 1
    const from = addDays(today, 7 * weeks - ((today.getDay() - firstWeekday + 7) % 7))
    return { ...place, from, to: addDays(from, 7) }
  }
  const isWeekend = today.getDay() === 0 || today.getDay() === 6
  const saturday = addDays(today, today.getDay() === 0 ? -1 : 6 - today.getDay())
  // "Next weekend" is not the coming one; "el próximo", except on a weekend, is.
  const isAfter = /^next/i.test(words) || (isWeekend && /pr[óo]ximo|que\s+viene|coming/iu.test(words))
  const isBefore = hasPassed || (!isWeekend && !isAfter && isPast(clauseOf(text, match.index), language))
  const from = addDays(saturday, isBefore ? -7 : isAfter ? 7 : 0)
  return { ...place, from, to: addDays(from, 2) }
}

/** Words that ask for whatever there is. With only these, the day is the whole question. */
const emptyWords: Record<ReadLanguage, ReadonlySet<string>> = {
  es: new Set(
    `que q k cual cuales hay habia hubo tengo tenes tienes tenemos tenia teniamos tuve tuvimos hacer hago hacemos hice hicimos haciamos
    debo deberia algo alguna algun alguno algunas algunos nada para por en de del a al el la las los lo un una unos unas me mi mis nos se te yo y o e
    es son era fue ir voy vamos pendiente pendientes tarea tareas plan planes planeado programado agendado anotado agenda cosa cosas actividad
    actividades recordar recordatorio recordatorios recuerdo recuerdos nota notas mas otra otro dia dias dime muestrame mostrame ver todo toda todos todas con desde hasta entre`
      .split(/\s+/),
  ),
  en: new Set(
    `what whats which is are was were do does did done doing i ve ll have has had got get to for on at in of the a an my me we us our am will would
    should must need be there any anything something everything all thing things stuff todo todos task tasks plan plans planned pending scheduled schedule
    agenda reminder reminders remember remind memory memories note notes going go up else more other day days tell show see and or with it from until between`
      .split(/\s+/),
  ),
}

/** The question without those places, or nothing if what is left asks nothing. In doubt, it does. */
function restOf(question: string, clean: string, places: { start: number; end: number }[], language: ReadLanguage): string {
  let rest = question
  for (const { start, end } of [...places].sort((a, b) => b.start - a.start)) {
    const before = rest.slice(0, start).replace(/(?:(?<!\p{L})(?:para|por|en|de|del|a|y|el|la|las|los|este|d[ií]a|desde|for|on|at|by|and|the|from)\s+)+$/iu, '')
    rest = `${before} ${rest.slice(exactEnd(question, clean, end))}`
  }
  rest = rest
    .replace(/\s+/g, ' ')
    .replace(/([¿¡])\s/g, '$1')
    .replace(/\s([?!.,;:])/g, '$1')
    .replace(/^[\s,;:.]+|[\s,;:]+$/g, '')
  const words = withoutAccents(rest).match(/[\p{L}\p{N}]+/gu) ?? []
  return words.every((word) => (word.length === 1 && /\p{L}/u.test(word)) || emptyWords[language].has(word)) ? '' : rest
}

/** The start of the one day that the words say, or null if they don't say one. */
function dayOf(text: string, result: Result, at: Date, language: ReadLanguage): Date | null {
  const { start, text: words, index } = result
  const today = atTime(at, 0, 0)
  if (/^(?:esta\s+(?:mañana|tarde|noche)|this\s+(?:morning|afternoon|evening)|tonight)$/iu.test(words)) return today
  if (!start.isCertain('day') && !start.isCertain('weekday')) return null
  // "ahora", how long something takes ("3 días", "a week") and, in English, "I sat" and "the sun".
  if (/^(?:ahora(?:\s+mismo)?|(?:right\s+)?now|[\p{L}\p{N}]+\s+(?:d[ií]as?|semanas?|horas?|minutos?|days?|weeks?|hours?|minutes?)|mar|sat|sun)$/u.test(words.toLowerCase())) {
    return null
  }
  // Every week, not one day.
  if (/(?<!\p{L})(?:los|las|cada|every|each)\s+$/iu.test(text.slice(0, index)) || /^(?:cada|every|each)\s/i.test(words)) return null

  const day = atTime(start.date(), 0, 0)
  const isOpen = !start.isCertain('year') || /^\p{L}+\s+\d{1,2}$/u.test(words)
  if (day < today || !isOpen || !isPast(clauseOf(text, index), language)) return day
  // "El domingo le presté la escalera": the last one, although Chrono always reads the next.
  if (!start.isCertain('day')) return weekdayBefore(today, day.getDay())
  if (!start.isCertain('year')) return new Date(day.getFullYear() - 1, day.getMonth(), day.getDate())
  for (let months = 0; months < 3; months++) {
    const before = new Date(today.getFullYear(), today.getMonth() - months, day.getDate())
    if (before.getDate() === day.getDate() && before <= today) return before
  }
  return day
}

/** The part of the sentence where those words are, without what comes before "para", which is still to come. */
function clauseOf(text: string, index: number): string {
  const limit = /[.,;:!?¿¡\n]|(?<!\p{L})(?:y|pero|que|para|and|but|that|for)(?!\p{L})/giu
  let start = 0
  for (const match of text.matchAll(limit)) {
    const end = match.index + match[0].length
    if (match.index >= index) return text.slice(start, match.index)
    start = end
  }
  return text.slice(start)
}

/** Verbs that say that it already happened. */
const pastVerbs: Record<ReadLanguage, RegExp> = {
  es: /(?<!\p{L})(?:fui|fue|fuimos|fueron|hice|hizo|hicimos|hicieron|tuve|tuvo|tuvimos|tuvieron|estuve|estuvo|estuvimos|estuvieron|vine|vino|vinimos|vinieron|puse|puso|pude|pudo|traje|trajo|di|dio|dimos|vi|vio|vimos|vieron|hubo|(?:prepar|compar|separ|repar|retir|tir|mir|admir|gir|esper|recuper|par|estir)é|(?!(?:caf|beb|jos|pur|comit|andr|paragu|carn|pat|porqu|qu)é)\p{L}+(?<![aei]r)é|\p{L}{2,}ó|\p{L}{2,}(?:aron|ieron)|(?!(?:aqu|all|ah|as)í)\p{L}{2,}[^aeiou\s]í)(?!\p{L})/iu,
  en: /(?<!\p{L})(?:did|went|had|was|were|lent|left|bought|paid|gave|got|saw|met|ate|took|came|sent|lost|found|made|sold|drove|(?!(?:need|bed|red|feed|seed|speed|supposed|unpaid)(?!\p{L}))\p{L}+ed)(?!\p{L})/iu,
}
/** These say it of something still to come: "quedé con Ana el viernes", "booked the dentist on Friday". */
const arrangingVerbs =
  /(?<!\p{L})(?:qued[éó]|quedaron|reserv[éó]|agend[éó]|acord[éó]|program[éó]|confirm[éó]|confirmaron|invit[éó]|invitaron|cambi[éó]|cambiaron|pas[éó]|pasaron|movi[óe]|movieron|posterg[óé]|postergaron|saqué|sacó|ped[ií]|prometió|avisó|avisaron|citó|citaron|booked|scheduled|planned|arranged|invited|moved|agreed|confirmed|postponed|changed|promised|rescheduled)(?!\p{L})/iu

const isPast = (clause: string, language: ReadLanguage) => pastVerbs[language].test(clause) && !arrangingVerbs.test(clause)

/** "En la mañana" is the morning, not tomorrow. */
function isPartOfDay(text: string, { index, text: words }: Result): boolean {
  return /^mañana$/i.test(words) && /(?:^|\P{L})(?:la|esta|cada|una)\s+$/iu.test(text.slice(0, index))
}

/** Where the words end, with the part of the day after them, and which one it is. */
function withPart(text: string, { index, text: words }: Result): { end: number; name: string | undefined } {
  const end = index + words.length
  // "mañana por la noche", "tomorrow in the evening"
  const part = /^\s*(?:(?:por|en|de|a)\s+la|in\s+the|at)\s+(mañana|tarde|noche|morning|afternoon|evening|night)(?!\p{L})/iu.exec(
    text.slice(end),
  )
  return { end: end + (part?.[0].length ?? 0), name: part?.[1] }
}

interface Reading {
  end: number
  date: Date
  hasTime: boolean
  /** Whether it is in the morning or in the afternoon was not written. */
  isGuess: boolean
}

function read(text: string, result: Result, now: Date): Reading | null {
  const { start } = result
  const { end, name: written } = withPart(text, result)
  const day = start.date()
  // Or in what Chrono read: "hoy en la noche", "tomorrow morning".
  const inside = /(?:la\s+(mañana|tarde|noche)|(morning|afternoon|evening|night))$/iu.exec(result.text)
  const name = written ?? inside?.[1] ?? inside?.[2] ?? (/tonight$/i.test(result.text) ? 'night' : undefined)
  const partHour = name ? partsOfDay[name.toLowerCase()] : undefined

  if (start.isCertain('hour')) {
    let hour = start.get('hour') ?? 0
    const minute = start.get('minute') ?? 0
    const afternoon = partHour !== undefined && partHour >= 12
    // "a las 3" is far more likely in the afternoon than at night.
    const isGuess = !start.isCertain('meridiem') && partHour === undefined && hour >= 1 && hour <= 7
    if (hour < 12 && (afternoon || isGuess)) hour += 12
    return { end, date: atTime(day, hour, minute), hasTime: true, isGuess }
  }
  if (partHour !== undefined) return { end, date: atTime(day, partHour, 0), hasTime: true, isGuess: true }
  const startOfDay = atTime(day, 0, 0)
  if (startOfDay < atTime(now, 0, 0)) return null
  return { end, date: withDay(null, startOfDay, now), hasTime: false, isGuess: false }
}
