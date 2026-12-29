import type { Contacts } from './contacts'

/** A browser has no form to add a contact, so on the web it is not offered. */
export const contacts: Contacts = {
  available: false,
  create: async () => 'unconfirmed',
  openSettings: async () => {},
}
