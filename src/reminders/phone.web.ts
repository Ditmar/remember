import type { Phone } from './alerts'

/** A browser cannot warn anyone once the page is closed, so on the web there are no reminders. */
export const phone: Phone = {
  permission: async () => 'unsupported',
  ask: async () => 'unsupported',
  openSettings: async () => {},
  scheduled: async () => [],
  schedule: async () => {},
  cancel: async () => {},
  address: async () => null,
  arrived: async () => [],
  dismiss: async () => {},
  onOpened: () => () => {},
}
