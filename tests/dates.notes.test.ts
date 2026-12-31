import { MemoriesApi } from '@/api/memories'
import { addDays, atTime, endOfDay } from '@/domain/dates'
import { emptyDraft, restoredDraft } from '@/domain/draft'
import { dateOf, type Memory } from '@/domain/memory'
import { findAskedDay, findMentionedDate, findNoteDate, noteDateAfterEdit } from '@/domain/mentionedDate'

/* `npm run test:zones` runs this file in several time zones. */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
/** Tuesday, December 29, 2026, at ten on the phone. */
const now = new Date(2026, 11, 29, 10)
const day = (offset: number) => atTime(addDays(now, offset), 0, 0)
const allDay = (offset: number) => ({ at: endOfDay(day(offset)).toISOString(), hasTime: false })
const at = (offset: number, hours: number, minutes = 0) => ({ at: atTime(day(offset), hours, minutes).toISOString(), hasTime: true })

describe(`the date of a memory, in ${zone}`, () => {
  it.each([
    ['es', 'pasado mañana tengo que ir al doctor', allDay(2)],
    ['es', 'pasado maniana tengo que ir al doctor', allDay(2)],
    ['es', 'pasado manana tengo que ir al doctor', allDay(2)],
    ['es', 'PASADO MAN;ANA tengo que ir al doctor', allDay(2)],
    ['es', 'ma;ana a las 10 doctor', at(1, 10)],
    ['es', 'Maniana tengo dentista a las 15:30', at(1, 15, 30)],
    ['es', 'el lunes devuelvo el libro', allDay(6)],
    ['es', 'esta noche ceno con Ana', allDay(0)],
    ['es', 'Ayer hablé con Ana, mañana viajo', allDay(1)],
    ['es', 'Compré pasajes para el viernes', allDay(3)],
    ['es', 'Quedé con Ana el viernes', allDay(3)],
    ['es', 'El lunes compraré pan', allDay(6)],
    ['en', 'the day after tomorrow I have to go to the doctor', allDay(2)],
    ['en', 'dentist tomorrow at 3 pm', at(1, 15)],
    ['en', 'Booked the dentist on Friday', allDay(3)],
    // Days that have passed.
    ['es', 'ayer fui al dentista', allDay(-1)],
    ['es', 'anoche cené con Ana', allDay(-1)],
    ['es', 'anteayer fui al dentista', allDay(-2)],
    ['es', 'hace 3 días llamé a Ana', allDay(-3)],
    ['es', 'Le presté la escalera a Carlos el domingo', allDay(-2)],
    ['es', 'el lunes 28 fui al cine', allDay(-1)],
    ['es', 'el viernes pasado vi a Ana', allDay(-4)],
    ['en', 'I went to the dentist yesterday', allDay(-1)],
    ['en', 'I lent my ladder to Mike on Sunday', allDay(-2)],
    ['en', 'last Friday I saw Ana', allDay(-4)],
    ['en', 'two days ago I paid', allDay(-2)],
    // The time is not made up, nor whether it is in the morning.
    ['es', 'ayer le presté 200 a Ana', allDay(-1)],
    ['es', 'mañana le doy 5 a Luis', allDay(1)],
    ['es', 'mañana a las 10 a Ana le toca dentista', at(1, 10)],
    ['es', 'mañana reunión 9 am', at(1, 9)],
    ['en', 'tomorrow give 200 a day to Ana', allDay(1)],
    ['es', 'mañana a las 7:40 sale el vuelo', allDay(1)],
    ['es', 'mañana por la tarde banco', allDay(1)],
  ])('%s: %s', (language, text, expected) => {
    expect(findNoteDate(text, language, now)).toEqual(expected)
  })

  it.each([
    ['es', 'en la maniana corro'],
    ['es', 'todos los lunes yoga'],
    ['es', 'La pizzería cierra los lunes'],
    ['es', 'El curso dura 3 días'],
    ['es', 'Mamá toma la pastilla a las 8'],
    ['es', 'La factura de noviembre fue de 180'],
    ['es', 'número de Charly 75732654'],
    ['es', 'fuimos al mar'],
    ['es', 'cita el 5/1/9999'],
    ['en', 'I sat with Ana'],
    ['en', 'Water the plant once a week'],
    ['en', 'every Monday yoga'],
    ['en', 'Mike now works at the library'],
    ['fr', 'demain dentiste'],
  ])('%s: "%s" does not say one day', (language, text) => {
    expect(findNoteDate(text, language, now)).toBeNull()
  })

  it('is offered with the words exactly as they were written', () => {
    for (const [text, words] of [
      ['maniana tengo dentista', 'maniana'],
      ['cita pasado man;ana.', 'pasado man;ana'],
      ['manana a las 3 dentista', 'manana a las 3'],
      ['Maniana por la maniana correr', 'Maniana por la maniana'],
      ['llamar maniana', 'maniana'],
    ] as const) {
      expect(findMentionedDate(text, 'es', now, now)?.words).toBe(words)
    }
    // As with "ñ".
    expect(findMentionedDate('en la maniana dejé las llaves', 'es', now, now)).toBeNull()
  })
})

it('does not offer an amount of money as a time', () => {
  expect(findMentionedDate('ayer le presté 200 a Ana', 'es', now, now)).toBeNull()
  expect(findMentionedDate('mañana le doy 200 a Ana', 'es', now, now)).toMatchObject({ words: 'mañana', hasTime: false })
})

describe(`the date after changing the text, in ${zone}`, () => {
  const before = { text: 'mañana doctor a las 10', createdAt: atTime(day(-3), 20, 0).toISOString(), mentionedDate: at(-2, 10) }
  const after = (text: string, changes: Partial<typeof before> = {}) => noteDateAfterEdit({ ...before, ...changes }, text, 'es', now)

  it('is on the same day while its words are the same', () => {
    expect(after('mañana doctor Rojas a las 10')).toEqual(at(-2, 10))
    expect(after('mañana doctor a las 11')).toEqual(at(-2, 11))
    expect(after('mañana doctor')).toEqual(allDay(-2))
    // Even if those words were written in another edit.
    expect(after('mañana doctor Rojas', { mentionedDate: allDay(0) as never })).toEqual(allDay(0))
    // And if an app from before did not send it.
    expect(after('mañana doctor Rojas', { mentionedDate: null as never })).toEqual(allDay(-2))
  })

  it('counts from now with other words, and can be gone', () => {
    expect(after('pasado mañana doctor')).toEqual(allDay(2))
    expect(after('mañana banco', { text: 'banco' })).toEqual(allDay(1))
    expect(after('doctor')).toBeNull()
  })
})

describe(`the days a question asks about, in ${zone}`, () => {
  const asked = (question: string, language = 'es', firstWeekday = 1, today = now) => {
    const found = findAskedDay(question, language, today, firstWeekday)
    return found && { words: found.words, from: found.from, to: found.to, rest: found.rest }
  }
  const only = (words: string, from: number, to = from + 1) => ({ words, from: day(from), to: day(to), rest: '' })

  it.each([
    ['es', '¿qué tengo que hacer mañana?', only('mañana', 1)],
    ['es', 'que tengo que hacer maniana', only('maniana', 1)],
    ['es', 'que tengo que hacer man;ana?', only('man;ana', 1)],
    ['es', '¿qué tengo pasado maniana a las 3?', only('pasado maniana a las 3', 2)],
    ['es', '¿tengo algo el lunes?', only('lunes', 6)],
    ['es', '¿tengo algo mañana por la mañana?', only('mañana', 1)],
    ['es', '¿qué hice ayer?', only('ayer', -1)],
    ['es', '¿qué hice el lunes?', only('lunes', -1)],
    ['es', '¿qué tengo hoy y mañana?', only('hoy', 0, 2)],
    ['en', 'what do I have tomorrow?', only('tomorrow', 1)],
    ['en', "What's on Friday?", only('on Friday', 3)],
    ['en', 'what did I do yesterday?', only('yesterday', -1)],
    // Weeks from Monday, and weekends.
    ['es', '¿qué tengo esta semana?', only('esta semana', -1, 6)],
    ['es', '¿tengo algo la próxima semana?', only('próxima semana', 6, 13)],
    ['es', 'qué hay la semana que viene', only('semana que viene', 6, 13)],
    ['es', '¿qué hice la semana pasada?', only('semana pasada', -8, -1)],
    ['es', '¿qué hago el fin de semana?', only('fin de semana', 4, 6)],
    ['es', '¿qué hice el fin de semana?', only('fin de semana', -3, -1)],
    ['en', 'anything this week?', only('this week', -1, 6)],
    ['en', 'what do I have next week?', only('next week', 6, 13)],
    ['en', 'plans for the weekend', only('the weekend', 4, 6)],
  ])('%s: "%s" asks nothing else', (language, question, expected) => {
    expect(asked(question, language)).toEqual(expected)
  })

  it.each([
    ['es', '¿mañana tengo doctor?', '¿tengo doctor?'],
    ['es', '¿tengo doctor maniana por la maniana?', '¿tengo doctor?'],
    ['es', '¿Qué tengo que comprar para el lunes?', '¿Qué tengo que comprar?'],
    ['es', '¿tengo reunión esta semana?', '¿tengo reunión?'],
    ['es', 'mañana, ¿a qué hora abre el gimnasio?', '¿a qué hora abre el gimnasio?'],
    ['en', 'do I have the dentist tomorrow?', 'do I have the dentist?'],
    ['en', 'is there a concert this weekend?', 'is there a concert?'],
    // A day that is not shown: everything is searched.
    ['es', '¿qué tengo el lunes o el jueves?', '¿qué tengo el lunes o el jueves?'],
  ])('%s: "%s" also asks for something', (language, question, rest) => {
    expect(asked(question, language)?.rest).toBe(rest)
  })

  it.each([
    ['es', '¿cuándo tengo que ir al doctor?'],
    ['es', '¿dónde está ahora mi pasaporte?'],
    ['es', '¿cuánto pagué de luz en noviembre?'],
    ['es', '¿dónde dejé las llaves en la maniana?'],
    ['es', '¿qué abre los lunes?'],
    ['en', 'how many times a week do I water the plant?'],
  ])('%s: "%s" asks about no day', (language, question) => {
    expect(asked(question, language)).toBeNull()
  })

  it('starts the week as the phone does, and knows the weekend from inside', () => {
    expect(asked('¿qué tengo esta semana?', 'es', 0)).toMatchObject({ from: day(-2), to: day(5) })
    const sunday = atTime(day(5), 18, 0)
    expect(asked('¿qué tengo esta semana?', 'es', 1, sunday)).toMatchObject({ from: day(-1), to: day(6) })
    expect(asked('¿qué tengo este fin de semana?', 'es', 1, sunday)).toMatchObject({ from: day(4), to: day(6) })
    expect(asked('¿qué tengo el próximo fin de semana?', 'es', 1, sunday)).toMatchObject({ from: day(11), to: day(13) })
  })
})

describe('what is sent of it', () => {
  const saved: Memory = {
    id: 'one', text: 'mañana doctor', person: null, place: null, item: null, task: null, photos: [], checklist: [],
    shared: null, documents: [], facts: [], warranty: null, conflicts: [],
    mentionedDate: null, createdAt: now.toISOString(), updatedAt: 'seen',
  }
  const content = { text: 'mañana doctor', person: null, place: null, item: null, task: null, checklist: [] }
  function api(dating: boolean, language = () => 'es', answer: object = { ...saved, updatedAt: now.toISOString() }) {
    const sent: { path: string; body?: Record<string, unknown> }[] = []
    const memories = new MemoriesApi(
      async (call) => {
        sent.push(call as never)
        return call.parse(answer)
      },
      language,
      () => null,
      () => dating,
    )
    return { memories, sent }
  }

  it('is counted from when it was written, and only sent if the API knows it', async () => {
    const [on, off] = [api(true), api(false)]
    await on.memories.create('one', content, now)
    expect(on.sent[0]?.body).toEqual({ id: 'one', text: 'mañana doctor', person: null, place: null, item: null, task: null, language: 'es', mentionedDate: allDay(1) })
    await off.memories.create('one', content, now)
    expect(off.sent[0]?.body).not.toHaveProperty('mentionedDate')

    const written = { before: { ...saved, mentionedDate: allDay(1) }, at: atTime(day(4), 9, 0) }
    await on.memories.edit('one', { text: 'mañana doctor Rojas' }, 'seen', written)
    expect(on.sent.at(-1)?.body).toEqual({ text: 'mañana doctor Rojas', language: 'es', mentionedDate: allDay(1), updatedAt: 'seen' })
    await on.memories.edit('one', { place: 'La Paz' }, 'seen', written)
    expect(on.sent.at(-1)?.body).toEqual({ place: 'La Paz', updatedAt: 'seen' })
    await off.memories.edit('one', { text: 'mañana doctor Rojas' }, 'seen', written)
    expect(off.sent.at(-1)?.body).toEqual({ text: 'mañana doctor Rojas', language: 'es', updatedAt: 'seen' })
  })

  it('never stops a memory from being saved', async () => {
    const { memories, sent } = api(true)
    // As if reading the date failed.
    await memories.create('one', content, null as never)
    expect(sent[0]?.body).toMatchObject({ text: 'mañana doctor' })
    expect(sent[0]?.body).not.toHaveProperty('mentionedDate')
  })

  it('is the one of the to-do first, and an older API has none', async () => {
    const task = { dueAt: allDay(3).at, hasTime: false, completedAt: null }
    expect(dateOf({ ...saved, task, mentionedDate: allDay(1) })).toEqual(allDay(3))
    expect(dateOf({ ...saved, task: { dueAt: null, hasTime: false, completedAt: null }, mentionedDate: allDay(1) })).toEqual(allDay(1))
    const { mentionedDate: _, ...old } = saved
    expect((await api(false, undefined, { ...old, updatedAt: now.toISOString() }).memories.get('one')).mentionedDate).toBeNull()
  })

  it('a draft from before does not say when it was written', () => {
    const { writtenAt: _, ...kept } = emptyDraft('one')
    expect(restoredDraft(kept as never).writtenAt).toBeNull()
  })

  it('brings every page of some days, once each', async () => {
    const asked: string[] = []
    const memory = (id: number) => ({ ...saved, id: String(id), updatedAt: now.toISOString(), mentionedDate: allDay(1) })
    const memories = new MemoriesApi(
      async (call) => {
        asked.push(call.path)
        const isFirst = !call.path.includes('cursor')
        return call.parse(isFirst ? { items: [memory(1), memory(2)], next: 'more' } : { items: [memory(2), memory(3)], next: null })
      },
      () => 'es',
      () => null,
      () => true,
    )
    expect((await memories.onDays(day(1), day(2))).map(({ id }) => id)).toEqual(['1', '2', '3'])
    expect(asked).toHaveLength(2)
    expect(asked[0]).toContain('dateFrom=')
  })
})
