import type { ContactFields } from '@/domain/contact'

/**
 * - `saved`: the phone said so.
 * - `unconfirmed`: the form was closed, and it is not known if the contact was
 *   saved. Most Android phones say the same after saving as after cancelling.
 * - `blocked`: the person does not let the app use the contacts.
 */
export type ContactOutcome = 'saved' | 'unconfirmed' | 'blocked'

/** The form of the phone to add a contact. The app never reads or writes the contacts by itself. */
export interface Contacts {
  readonly available: boolean
  /** Opens the form with exactly this. It rejects if the phone cannot open it. */
  create(contact: ContactFields, words: { cancel: string }): Promise<ContactOutcome>
  openSettings(): Promise<void>
}
