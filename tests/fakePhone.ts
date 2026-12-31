import type { NotificationRequestInput, NotificationResponse } from 'expo-notifications'

interface Saved {
  identifier: string
  content: { title: string; body: string; data: Record<string, unknown> }
}

/** The notifications of a phone, in place of `expo-notifications`. */
class FakePhone {
  answer: 'granted' | 'blocked' = 'granted'
  permission: 'granted' | 'undecided' | 'blocked' = 'undecided'
  asked = 0
  scheduled = new Map<string, Saved & { at: number }>()
  arrived = new Map<string, Saved>()
  /** Where the API can reach it. Null on a simulator. */
  token: string | null = null
  private last: NotificationResponse | null = null
  private listeners = new Set<(response: NotificationResponse) => void>()

  reset(): void {
    Object.assign(this, { answer: 'granted', permission: 'undecided', asked: 0, last: null, token: null })
    this.scheduled = new Map()
    this.arrived = new Map()
  }

  /** The time of an alert has come. */
  ring(id: string): void {
    const alert = this.scheduled.get(id)
    if (!alert) throw new Error('There is no such alert.')
    this.scheduled.delete(id)
    this.arrived.set(id, alert)
  }

  /** Something that the API sent. */
  receive(id: string, data: Record<string, unknown>): void {
    this.arrived.set(id, { identifier: id, content: { title: 'Reminder', body: 'x', data } })
  }

  press(id: string): void {
    const request = this.arrived.get(id)
    this.arrived.delete(id)
    this.last = { actionIdentifier: 'default', notification: { request } } as unknown as NotificationResponse
    for (const listener of this.listeners) listener(this.last)
  }

  get texts(): string[] {
    return [...this.scheduled.values()].map(({ content }) => content.body)
  }

  private status = () => ({ granted: this.permission === 'granted', canAskAgain: this.permission === 'undecided' })

  readonly module = {
    DEFAULT_ACTION_IDENTIFIER: 'default',
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler: () => {},
    getPermissionsAsync: async () => this.status(),
    requestPermissionsAsync: async () => {
      this.asked += 1
      this.permission = this.answer
      return this.status()
    },
    getAllScheduledNotificationsAsync: async () => [...this.scheduled.values()],
    scheduleNotificationAsync: async ({ identifier = '', content, trigger }: NotificationRequestInput) => {
      const { date } = trigger as { date: number }
      if (date <= Date.now()) throw new Error('The date has passed.')
      this.scheduled.set(identifier, { identifier, content: content as Saved['content'], at: date })
    },
    cancelScheduledNotificationAsync: async (id: string) => void this.scheduled.delete(id),
    getExpoPushTokenAsync: async () => {
      if (!this.token) throw new Error('This is not a phone.')
      return { type: 'expo', data: this.token }
    },
    getPresentedNotificationsAsync: async () => [...this.arrived.values()].map((request) => ({ request })),
    dismissNotificationAsync: async (id: string) => void this.arrived.delete(id),
    getLastNotificationResponse: () => this.last,
    clearLastNotificationResponse: () => void (this.last = null),
    addNotificationResponseReceivedListener: (listener: (response: NotificationResponse) => void) => {
      this.listeners.add(listener)
      return { remove: () => this.listeners.delete(listener) }
    },
  }
}

export const phone = new FakePhone()
