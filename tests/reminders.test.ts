import { addDays, atTime, endOfDay } from '@/domain/dates'
import type { Memory } from '@/domain/memory'
import { type Alert, alertsFor, MAX_ALERTS, type Permission, type Phone } from '@/reminders/alerts'
import { Reminders } from '@/reminders/reminders'
import type { Storage } from '@/storage/storage'

const HOUR = 60 * 60 * 1000
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString()
const memory = (id: string, dueAt: string | null, changes: Partial<Memory> = {}): Memory => ({
  id,
  photos: [],
  checklist: [],
  mentionedDate: null,
  shared: null,
  documents: [],
  facts: [],
  warranty: null,
  conflicts: [],
  text: `Memory ${id}`,
  person: null,
  place: null,
  item: null,
  task: { dueAt, hasTime: dueAt !== null, completedAt: null },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...changes,
})

/** Slow on purpose: every call takes a turn, like the real one. */
class SlowPhone implements Phone {
  allowed: Permission = 'granted'
  readonly alerts = new Map<string, Alert>()
  readonly shown = new Map<string, Alert>()
  readonly calls: string[] = []
  failing = ''
  permission = async () => this.allowed
  ask = async () => this.allowed
  openSettings = async () => {}
  scheduled = async () => [...this.alerts.values()]
  address = async () => null
  arrived = async () => [...this.shown.values()]
  dismiss = async (id: string) => void this.shown.delete(id)
  onOpened = () => () => {}
  async schedule(alert: Alert) {
    await new Promise((resolve) => setTimeout(resolve, 1))
    this.calls.push(`schedule ${alert.id}`)
    if (alert.id === this.failing) throw new Error('No.')
    this.alerts.set(alert.id, alert)
  }
  async cancel(id: string) {
    await new Promise((resolve) => setTimeout(resolve, 1))
    this.calls.push(`cancel ${id}`)
    this.alerts.delete(id)
  }
  get ids() {
    return [...this.alerts.keys()].sort()
  }
}

function storage(): Storage & { saved: Map<string, string> } {
  const saved = new Map<string, string>()
  return {
    saved,
    get: async (key) => saved.get(key) ?? null,
    set: async (key, value) => void saved.set(key, value),
    remove: async (key) => void saved.delete(key),
  }
}

const english = { title: 'You wanted to remember', channel: 'Reminders' }

async function open(phone = new SlowPhone(), device = storage(), words = () => english) {
  const reminders = new Reminders(phone, device, words)
  await reminders.start()
  await reminders.open('ana')
  return { phone, device, reminders }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 60))

describe('what gets an alert', () => {
  const now = new Date('2026-11-09T12:00:00.000Z')
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString()

  it('is only what is pending and still to come, the soonest first', () => {
    const memories = [
      memory('later', at(60)),
      memory('soon', at(5)),
      memory('past', at(-5)),
      memory('undated', null),
      memory('done', at(5), { task: { dueAt: at(5), hasTime: true, completedAt: at(-1) } }),
      memory('note', null, { task: null }),
    ]
    expect(alertsFor('ana', memories, now, english.title).map(({ id }) => id)).toEqual(['soon', 'later'])
  })

  it('never goes over what iOS keeps', () => {
    const memories = Array.from({ length: 100 }, (_, index) => memory(String(index), at(100 - index)))
    const alerts = alertsFor('ana', memories, now, english.title)
    expect(alerts).toHaveLength(MAX_ALERTS)
    expect(alerts[0]?.id).toBe('99')
  })

  it('is at nine in the morning without a time, and none once that has passed', () => {
    const today = new Date(2026, 10, 9)
    const day = (id: string, date: Date, completedAt: string | null = null) =>
      memory(id, null, { task: { dueAt: endOfDay(date).toISOString(), hasTime: false, completedAt } })
    const memories = [
      memory('at ten', atTime(addDays(today, 1), 10, 0).toISOString()),
      day('today', today),
      day('tomorrow', addDays(today, 1)),
      day('done', addDays(today, 1), today.toISOString()),
    ]
    const alerts = (now: Date) => alertsFor('ana', memories, now, english.title).map(({ id, at }) => [id, at])
    const nine = (date: Date) => atTime(date, 9, 0).getTime()
    const later = [['tomorrow', nine(addDays(today, 1))], ['at ten', atTime(addDays(today, 1), 10, 0).getTime()]]
    expect(alerts(atTime(today, 8, 59))).toEqual([['today', nine(today)], ...later])
    expect(alerts(atTime(today, 9, 0))).toEqual(later)
  })

  it('keeps to the limit, by when each one warns and not by its date', () => {
    const today = new Date(2026, 10, 9)
    const timed = Array.from({ length: MAX_ALERTS }, (_, index) => memory(String(index), atTime(today, 10, index % 60).toISOString()))
    const day = memory('day', null, { task: { dueAt: endOfDay(today).toISOString(), hasTime: false, completedAt: null } })
    const alerts = alertsFor('ana', [...timed, day], atTime(today, 8, 0), english.title)
    expect(alerts).toHaveLength(MAX_ALERTS)
    expect(alerts[0]?.id).toBe('day')
    expect(new Set(alerts.map(({ id }) => id)).size).toBe(MAX_ALERTS)
  })

  it('shortens a long text without breaking an emoji', () => {
    const [alert] = alertsFor('ana', [memory('1', at(5), { text: '🪜'.repeat(300) })], now, english.title)
    expect(alert?.text).toBe(`${'🪜'.repeat(200)}…`)
  })
})

describe('the alerts of the phone', () => {
  it('follow every change, and touch only what is different', async () => {
    const { phone, reminders } = await open()
    const first = memory('1', inHours(1))
    const second = memory('2', inHours(2))
    reminders.update('ana', [first, second])
    await settle()
    expect(phone.ids).toEqual(['1', '2'])

    phone.calls.length = 0
    const moved = memory('2', inHours(5))
    reminders.update('ana', [first, moved])
    await settle()
    expect(phone.calls).toEqual(['schedule 2'])
    expect(phone.alerts.get('2')?.at).toBe(Date.parse(moved.task?.dueAt ?? ''))

    reminders.update('ana', [first])
    await settle()
    expect(phone.ids).toEqual(['1'])
  })

  it('are written again in the language that is chosen', async () => {
    let words = english
    const { phone, reminders } = await open(undefined, undefined, () => words)
    reminders.update('ana', [memory('1', inHours(1))])
    await settle()
    expect(phone.alerts.get('1')?.title).toBe('You wanted to remember')
    words = { title: 'Querías recordar', channel: 'Recordatorios' }
    reminders.rewrite()
    await settle()
    expect(phone.alerts.get('1')).toMatchObject({ title: 'Querías recordar', text: 'Memory 1' })
  })

  it('end up as in the last change when several come at once', async () => {
    const { phone, reminders } = await open()
    reminders.update('ana', [memory('1', inHours(1)), memory('2', inHours(1)), memory('3', inHours(1))])
    await Promise.resolve()
    reminders.update('ana', [memory('4', inHours(1))])
    await settle()
    expect(phone.ids).toEqual(['4'])
  })

  it('are all gone after signing out, even while they are being scheduled', async () => {
    const { phone, reminders } = await open()
    reminders.update('ana', [memory('1', inHours(1)), memory('2', inHours(1)), memory('3', inHours(1))])
    await new Promise((resolve) => setTimeout(resolve, 3))
    phone.shown.set('0', { id: '0', owner: 'ana', title: '', text: 'A secret', at: 0 })
    await reminders.clear()
    expect(phone.ids).toEqual([])
    expect(phone.shown.size).toBe(0)
    // An answer that was on its way.
    reminders.update('ana', [memory('1', inHours(1))])
    await settle()
    expect(phone.ids).toEqual([])
  })

  it('stay until the list arrives, but those of another account go at once', async () => {
    const phone = new SlowPhone()
    phone.alerts.set('1', { id: '1', owner: 'ana', title: english.title, text: 'Memory 1', at: Date.now() + HOUR })
    phone.alerts.set('2', { id: '2', owner: 'luis', title: english.title, text: 'A secret', at: Date.now() + HOUR })
    await open(phone)
    expect(phone.ids).toEqual(['1'])
  })

  it('do not stop because one fails, and it is tried again', async () => {
    const { phone, reminders } = await open()
    phone.failing = '1'
    const memories = [memory('1', inHours(1)), memory('2', inHours(2))]
    reminders.update('ana', memories)
    await settle()
    expect(phone.ids).toEqual(['2'])
    phone.failing = ''
    reminders.update('ana', memories)
    await settle()
    expect(phone.ids).toEqual(['1', '2'])
  })

  it('leave the list of the phone once they are done, and stay there while they are not', async () => {
    const { phone, reminders } = await open()
    const alert = (id: string) => ({ id, owner: 'ana', title: '', text: '', at: Date.now() - HOUR })
    phone.shown.set('pending', alert('pending'))
    phone.shown.set('done', alert('done'))
    phone.shown.set('moved', alert('moved'))
    reminders.update('ana', [memory('pending', inHours(-1)), memory('moved', inHours(3))])
    await settle()
    expect([...phone.shown.keys()]).toEqual(['pending'])
  })
})

describe('one without a time that already arrived', () => {
  afterEach(() => jest.useRealTimers())

  it('stays on the list of the phone during its day', async () => {
    const today = new Date(2026, 10, 9)
    jest.useFakeTimers({ now: atTime(today, 12, 0), doNotFake: ['setTimeout'] })
    const { phone, reminders } = await open()
    const day = memory('day', null, { task: { dueAt: endOfDay(today).toISOString(), hasTime: false, completedAt: null } })
    phone.shown.set('day', { id: 'day', owner: 'ana', title: '', text: '', at: atTime(today, 9, 0).getTime() })
    reminders.update('ana', [day])
    await settle()
    expect([...phone.shown.keys()]).toEqual(['day'])
    expect(phone.ids).toEqual([])
    reminders.update('ana', [{ ...day, task: { ...day.task!, completedAt: today.toISOString() } }])
    await settle()
    expect(phone.shown.size).toBe(0)
  })
})

describe('turning them off', () => {
  it('removes them, is remembered, and brings them back', async () => {
    const { phone, device, reminders } = await open()
    reminders.update('ana', [memory('1', inHours(1))])
    await settle()
    await reminders.turn(false)
    await settle()
    expect(phone.ids).toEqual([])
    expect((await open(phone, device)).reminders.getStatus()).toBe('off')

    await reminders.turn(true)
    await settle()
    expect(phone.ids).toEqual(['1'])
    expect(device.saved.size).toBe(0)
  })

  it('notices when the permission changes outside the app', async () => {
    const { phone, reminders } = await open()
    const memories = [memory('1', inHours(1))]
    reminders.update('ana', memories)
    await settle()
    phone.allowed = 'blocked'
    await reminders.refresh()
    expect(reminders.getStatus()).toBe('blocked')
    phone.allowed = 'granted'
    await reminders.refresh()
    await settle()
    expect(reminders.getStatus()).toBe('on')
    expect(phone.ids).toEqual(['1'])
  })
})
