import { findAskedDay, findMentionedDate } from '@/domain/mentionedDate'

// Sunday, December 27, 2026, at 10:00 on the phone.
const now = new Date(2026, 11, 27, 10, 0)
const at = (month: number, day: number, hours: number, minutes = 0) => new Date(2026 + (month < 12 ? 1 : 0), month - 1, day, hours, minutes)

const found = (text: string, language = 'es', writtenAt = now) => findMentionedDate(text, language, writtenAt, now)

describe('a date in the words of the person', () => {
  it.each([
    ['mañana tengo que ir al dentista', 'mañana', at(12, 28, 9), false],
    ['mañana a las 15:30 dentista', 'mañana a las 15:30', at(12, 28, 15, 30), true],
    ['mañana a las 3 tengo dentista', 'mañana a las 3', at(12, 28, 15), true],
    ['mañana a las 7 de la mañana correr', 'mañana a las 7 de la mañana', at(12, 28, 7), true],
    ['mañana a las 10 llamar al banco', 'mañana a las 10', at(12, 28, 10), true],
    ['mañana por la mañana llamar a Ana', 'mañana por la mañana', at(12, 28, 9), true],
    ['mañana en la noche cenar con Ana', 'mañana en la noche', at(12, 28, 20), true],
    ['hoy en la noche pagar la luz', 'hoy en la noche', at(12, 27, 20), true],
    ['hoy pagar la luz', 'hoy', at(12, 27, 11), false],
    ['pasado mañana es el cumpleaños de Ana', 'pasado mañana', at(12, 29, 9), false],
    ['el viernes devuelvo el libro', 'viernes', at(1, 1, 9), false],
    ['el lunes 4 empiezo el gimnasio', 'lunes 4', at(1, 4, 9), false],
    ['el lunes 28 a las 10 llamar a Ana', 'lunes 28 a las 10', at(12, 28, 10), true],
    ['el 5 de enero cita con el doctor', '5 de enero', at(1, 5, 9), false],
    ['el 5/1 cita con el doctor', '5/1', at(1, 5, 9), false],
    ['dentro de 3 días vence el seguro', 'dentro de 3 días', at(12, 30, 9), false],
    ['Mañana es feriado', 'Mañana', at(12, 28, 9), false],
    ['mañana tengo dentista a las 3', 'mañana', at(12, 28, 15), true],
    ['el viernes reunión a las 10:30', 'viernes', at(1, 1, 10, 30), true],
  ])('%s', (text, words, date, hasTime) => {
    expect(found(text)).toEqual({ words, date, hasTime })
  })

  it.each([
    ['tomorrow I have to go to the dentist', 'tomorrow', at(12, 28, 9), false],
    ['call Ana next friday at 3pm', 'next friday at 3pm', at(1, 1, 15), true],
    ['tomorrow morning call the bank', 'tomorrow morning', at(12, 28, 9), true],
    ['pay the bill tonight', 'tonight', at(12, 27, 20), true],
    ['Tomorrow I have the dentist at 9 am', 'Tomorrow', at(12, 28, 9), true],
  ])('%s', (text, words, date, hasTime) => {
    expect(found(text, 'en')).toEqual({ words, date, hasTime })
  })

  it.each([
    'en la mañana dejé las llaves en el cajón',
    'ayer le presté la escalera a Carlos',
    'presté 2 libros a Carlos',
    'las llaves están en el cajón',
  ])('finds nothing to come in "%s"', (text) => {
    expect(found(text)).toBeNull()
  })

  it('counts from when it was written', () => {
    const lastWeek = new Date(2026, 11, 20, 18, 0)
    expect(found('mañana tengo que ir al dentista', 'es', lastWeek)).toBeNull()
    expect(found('el 5 de enero cita con el doctor', 'es', lastWeek)?.date).toEqual(at(1, 5, 9))
  })

  it('only reads the languages it knows', () => {
    expect(found('demain dentiste', 'fr')).toBeNull()
    expect(found('mañana dentista', 'es-BO')?.words).toBe('mañana')
  })
})

describe('the day a question asks about', () => {
  const day = (month: number, date: number) => at(month, date, 0)
  const asked = (question: string, language = 'es') => {
    const found = findAskedDay(question, language, now, 1)
    return found && [found.words, found.from, found.to]
  }

  it.each([
    ['¿qué tengo que hacer el lunes 28?', 'lunes 28', day(12, 28), day(12, 29)],
    ['qué tengo que hacer hoy', 'hoy', day(12, 27), day(12, 28)],
    ['qué tengo mañana a las 3', 'mañana a las 3', day(12, 28), day(12, 29)],
    ['qué hice ayer', 'ayer', day(12, 26), day(12, 27)],
    ['qué tengo pasado mañana', 'pasado mañana', day(12, 29), day(12, 30)],
    ['qué tengo el 5 de enero', '5 de enero', day(1, 5), day(1, 6)],
  ])('%s', (question, words, from, to) => {
    expect(asked(question)).toEqual([words, from, to])
  })

  it('also in English, and nothing without a day', () => {
    expect(asked('what do I have to do tomorrow?', 'en')).toEqual(['tomorrow', day(12, 28), day(12, 29)])
    expect(asked('¿a quién le presté la escalera?')).toBeNull()
    expect(asked('¿dónde dejé las llaves en la mañana?')).toBeNull()
  })
})
