import { screen, waitFor } from '@testing-library/react-native'
import { type Context, withContext, withoutAdded } from '@/domain/context'
import { atTime } from '@/domain/dates'
import { draftOf, emptyDraft, restoredDraft } from '@/domain/draft'
import { isDueOn, markDays } from '@/domain/lists'
import { changesBetween, contentOf, isToCome } from '@/domain/memory'
import { dayOf, daysText, type Repeat, startingOn, usualEnd, weekdays, zoneOfPhone } from '@/domain/repeat'
import { en } from '@/language/words/en'
import { es } from '@/language/words/es'
import type { FakeApi } from './fakeApi'
import { phone } from './fakePhone'
import { ANA, choose, newPhone, open, press, TODAY, user, write } from './signedIn'

const NOTE = 'Practise Duolingo from Monday to Friday at 7 pm'
const workdays = weekdays.slice(0, 5)
/** At seven in the evening, some days after that Monday. */
const evening = (days: number) => new Date(2026, 11, 28 + days, 19)
const at = (days: number) => evening(days).toISOString()
const repeat: Repeat = { days: workdays, until: '2027-01-05', timeZone: zoneOfPhone() }
const { form: t, memory: m, repeat: r } = en
let api: FakeApi

const start = async (flags: Record<string, boolean> = { series: true }) => {
  api = await newPhone(flags)
  phone.permission = 'granted'
}
const add = (first = 0) => api.add(ANA, { text: NOTE, task: { dueAt: at(first), completedAt: null, repeat } })
const sent = (method: string, path: string | RegExp = /^\/memories/) => api.callsTo(method, path).map(({ body }) => body)
const alerts = () => [...phone.scheduled.values()].map((alert) => alert.at).sort()
const times = (...days: number[]) => days.map((day) => evening(day).getTime())
const day = async (name: string) => user.press(await screen.findByRole('checkbox', { name }))

afterEach(() => jest.useRealTimers())

describe('a series by hand', () => {
  it('starts on the first of its days, lasts three months, and can be changed before saving', async () => {
    await start()
    await open()
    await press('Save a memory')
    await write(t.text, NOTE)
    await user.press(await screen.findByRole('switch', { name: t.pending }))
    expect(screen.queryByRole('switch', { name: r.turnOn })).toBeNull()
    await press(t.addDate)
    await choose(/December 28/)
    await press('Use this date')
    await user.press(await screen.findByRole('switch', { name: r.turnOn }))
    expect(await screen.findByRole('checkbox', { name: 'Monday' })).toBeChecked()
    // The last one can't be taken away.
    await day('Monday')
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeChecked()
    await day('Wednesday')
    await day('Monday')
    await press(t.save)
    await screen.findByText(t.saved)
    expect(sent('POST')).toMatchObject([{ task: { repeat: { days: ['wednesday'], until: '2027-03-27', timeZone: zoneOfPhone() } } }])
    const [{ task }] = sent('POST') as [{ task: { dueAt: string } }]
    expect(dayOf(new Date(task.dueAt))).toBe('2026-12-30')
    // The API moved nothing, so there was nothing to correct.
    expect(sent('PATCH')).toEqual([])
    await waitFor(() => expect(phone.scheduled.size).toBeGreaterThan(5))
  })

  it('is not offered with the flag off, but one that is there can be stopped', async () => {
    await start({})
    add()
    await open()
    await press(/Practise Duolingo/)
    expect(await screen.findByText(/Repeats Monday to Friday, until Jan 5, 2027/)).toBeOnTheScreen()
    await press(m.edit)
    await user.press(await screen.findByRole('switch', { name: r.turnOn }))
    expect(screen.queryByRole('switch', { name: r.turnOn })).toBeOnTheScreen()
    await press(t.saveChanges)
    await screen.findByText(t.changesSaved)
    expect(sent('PATCH')).toMatchObject([{ task: { dueAt: at(0), repeat: null } }])
    await waitFor(() => expect(alerts()).toEqual(times(0)))
    await press(m.edit)
    await screen.findByLabelText(t.text)
    expect(screen.queryByRole('switch', { name: r.turnOn })).toBeNull()
  })

  it('says why it was not saved if it was just turned off', async () => {
    await start()
    await open()
    await press('Save a memory')
    await write(t.text, NOTE)
    await user.press(await screen.findByRole('switch', { name: t.pending }))
    await press(t.addDate)
    await choose(/December 28/)
    await press('Use this date')
    await user.press(await screen.findByRole('switch', { name: r.turnOn }))
    api.flags.series = false
    await press(t.save)
    expect(await screen.findByText(new RegExp(r.off))).toBeOnTheScreen()
  })
})

describe('a series that was saved', () => {
  it('warns each day, and doing one leaves the rest', async () => {
    await start()
    const { id } = add()
    await open()
    await waitFor(() => expect(alerts()).toEqual(times(0, 1, 2, 3, 4, 7, 8)))
    await press(/Practise Duolingo/)
    await press(m.markDone)
    expect(await screen.findByText(/^Done\. The next one: Tomorrow · 7:00/)).toBeOnTheScreen()
    expect(sent('POST', `/memories/${id}/complete`)).toEqual([{ dueAt: at(0) }])
    await waitFor(() => expect(alerts()).toEqual(times(1, 2, 3, 4, 7, 8)))
    await press(m.undo)
    await waitFor(() => expect(alerts()).toEqual(times(0, 1, 2, 3, 4, 7, 8)))
  })

  it('opens from any of its alerts, and takes away those that were done or left behind', async () => {
    await start()
    const { id } = add()
    await open()
    await waitFor(() => expect(phone.scheduled.size).toBe(7))
    for (const count of [0, 1]) {
      jest.setSystemTime(new Date(evening(count).getTime() + 1000))
      phone.ring(`${id}@${evening(count).getTime()}`)
    }
    phone.press(`${id}@${evening(1).getTime()}`)
    expect(await screen.findByText(m.overdue)).toBeOnTheScreen()
    expect(phone.arrived.size).toBe(1)
    await press(m.markDone)
    await waitFor(() => expect(phone.arrived.size).toBe(0))
    expect(alerts()).toEqual(times(2, 3, 4, 7, 8))
  })
})

describe('a series that the AI made', () => {
  it('is saved and told when it reads it in the words', async () => {
    await start({ series: true, assistedSave: true })
    api.context = () => ({ person: null, place: null, item: null, task: { dueAt: at(0), hasTime: true, repeat }, mentionedDate: null })
    await open()
    await press('Save a memory')
    await write(t.text, NOTE)
    await press(t.save)
    expect(await screen.findByText(/^Memory saved with: Today · 7:00 PM · Monday to Friday, until Jan 5, 2027$/)).toBeOnTheScreen()
    expect(sent('POST', '/memories')).toMatchObject([{ task: { dueAt: at(0), repeat } }])
    expect(sent('PATCH')).toEqual([])
  })

  const context: Context = { person: null, place: null, item: null, task: { dueAt: at(0), hasTime: true, repeat }, mentionedDate: null }
  const draft = { ...emptyDraft('1'), text: NOTE }

  it('goes with the date that the person chose, if it is one of its days', () => {
    expect(withContext({ ...draft, pending: true, dueAt: at(2) }, context, TODAY).draft).toMatchObject({ dueAt: at(2), repeat })
    // On a Saturday.
    expect(withContext({ ...draft, pending: true, dueAt: at(5) }, context, TODAY).added).toEqual({})
  })

  it('goes away with its words, unless the person changed it', () => {
    const { draft: filled, added } = withContext(draft, context, TODAY)
    expect(withoutAdded(filled, added)).toMatchObject({ pending: false, dueAt: null, repeat: undefined })
    const changed = { ...filled, repeat: { ...repeat, days: [...workdays.slice(0, 3)] } }
    expect(withoutAdded(changed, added)).toMatchObject({ pending: true, dueAt: at(0), repeat: { days: workdays.slice(0, 3) } })
  })
})

describe('the days of a series', () => {
  const due = { dueAt: at(5), hasTime: true }

  it('start on the first one to come, and do not end before it', () => {
    expect(startingOn(due, repeat, TODAY)).toMatchObject({ dueAt: at(7), repeat: { until: '2027-01-05' } })
    expect(startingOn(due, { days: ['wednesday'], until: '2027-01-01' }, TODAY)).toMatchObject({ dueAt: at(9), repeat: { until: usualEnd(evening(9)) } })
    // At nine, when it is ten.
    expect(startingOn({ dueAt: atTime(TODAY, 9, 0).toISOString(), hasTime: true }, repeat, TODAY).dueAt).toBe(atTime(evening(1), 9, 0).toISOString())
    expect(usualEnd(new Date(2026, 10, 30))).toBe('2027-02-27')
    expect(usualEnd(new Date(2027, 0, 4))).toBe('2027-04-03')
  })

  it('are all in the calendar', async () => {
    await start()
    const memory = { ...add(), task: { dueAt: at(-3), hasTime: true, completedAt: null, repeat: { ...repeat, upcoming: [at(0), at(1)] } } }
    expect([-3, 0, 1, 2].map((each) => isDueOn(memory, evening(each)))).toEqual([true, true, true, false])
    expect([...markDays([memory], TODAY).values()]).toEqual(['overdue', 'today', 'upcoming'])
    expect(isToCome(memory, TODAY)).toBe(true)
    // What only the API says is neither kept in a draft nor a change.
    expect(changesBetween(contentOf(memory), contentOf({ ...memory, task: { ...memory.task, repeat } }))).toEqual({})
    expect(restoredDraft(JSON.parse(JSON.stringify(draftOf(memory)))).repeat).toEqual(repeat)
  })

  it('are said in both languages', () => {
    const said = (...days: Repeat['days']) => [es, en].map((words) => daysText(days, words.repeat))
    expect(said(...weekdays)).toEqual(['todos los días', 'every day'])
    expect(said(...workdays)).toEqual(['de lunes a viernes', 'Monday to Friday'])
    expect(said('tuesday')).toEqual(['los martes', 'on Tuesdays'])
    expect(said('monday', 'wednesday', 'saturday')).toEqual(['los lunes, miércoles y sábados', 'on Mondays, Wednesdays and Saturdays'])
    expect(es.repeat.repeats(es.repeat.text('de lunes a viernes', '30 mar'))).toBe('Se repite de lunes a viernes, hasta el 30 mar')
  })
})
