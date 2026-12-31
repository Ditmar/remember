import { alertTime, datesOf, type Memory } from '@/domain/memory'

/** A notification for one memory. It has the id of the memory, so there is never more than one for each. Of a series, one for each time. */
export interface Alert {
  id: string
  /** The account it belongs to. */
  owner: string
  /** In the language of the app. */
  title: string
  text: string
  /** In milliseconds. */
  at: number
}

export type AlertKey = Pick<Alert, 'id' | 'owner'>

export type Permission = 'granted' | 'undecided' | 'blocked' | 'unsupported'

export interface ArrivedAlert extends AlertKey {
  /** The API sent it, about something shared. Its id is not that of the memory. */
  isSent?: boolean
}

/** Where the API can reach this phone. */
export interface PushAddress {
  token: string
  platform: 'ios' | 'android'
}

/** What the app needs from the notifications of a phone. */
export interface Phone {
  permission(): Promise<Permission>
  /**
   * Shows the question of the system. It can only be asked once or twice: later answers `blocked` at once.
   * `channel` is the name that Android shows for these notifications.
   */
  ask(channel: string): Promise<Permission>
  openSettings(): Promise<void>
  /** Those that have not arrived yet. */
  scheduled(): Promise<Alert[]>
  /** Replaces the one that memory had. */
  schedule(alert: Alert, channel: string): Promise<void>
  cancel(id: string): Promise<void>
  /** Null if it can't be reached: a simulator, or an app built without it. */
  address(): Promise<PushAddress | null>
  /** Those that arrived and are still on the phone's list. */
  arrived(): Promise<ArrivedAlert[]>
  dismiss(id: string): Promise<void>
  /** Someone pressed one, even if that is what opened the app. */
  onOpened(listener: (alert: AlertKey) => void): () => void
}

/** iOS keeps only 64 and forgets the rest. The later ones are scheduled as the first ones pass. */
export const MAX_ALERTS = 60

const MAX_TEXT = 200

/** What a notification says, apart from the memory. */
export interface AlertWords {
  title: string
  channel: string
}

/** The alerts for what is pending: only those whose time has not passed, the soonest first. */
export function alertsFor(owner: string, memories: readonly Memory[], now: Date, title: string): Alert[] {
  return memories
    .flatMap(({ id, text, task }) => {
      if (!task || task.completedAt) return []
      return datesOf(task).flatMap((dueAt) => {
        const at = alertTime({ ...task, dueAt })
        return at && at > now ? [{ id: task.repeat ? `${id}${MARK}${at.getTime()}` : id, owner, title, text: shorten(text), at: at.getTime() }] : []
      })
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_ALERTS)
}

/** The ids of the memories don't have it. */
const MARK = '@'

export const memoryIdOf = (alertId: string): string => alertId.split(MARK)[0]!

/** Whether one that arrived is of something that is still to be done. `soon`: a little after now, because phones are not exact. */
export function isStillDue({ id, task }: Memory, alertId: string, soon: Date): boolean {
  const at = task && !task.completedAt ? alertTime(task) : null
  if (!at || at > soon || memoryIdOf(alertId) !== id) return false
  const time = alertId.split(MARK)[1]
  // Of a series, those before the next one were done or left behind.
  return task!.repeat ? Number(time) >= at.getTime() : time === undefined
}

function shorten(text: string): string {
  // By characters, so that an emoji is never cut in half.
  const characters = Array.from(text)
  return characters.length > MAX_TEXT ? `${characters.slice(0, MAX_TEXT).join('').trimEnd()}…` : text
}
