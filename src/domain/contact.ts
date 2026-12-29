/** What the person sees and corrects before their phone opens its own form. */
export interface ContactFields {
  name: string
  phone: string
}

export type ContactErrors = Partial<Record<keyof ContactFields, string>>

export interface ContactWords {
  name: string
  phone: string
  tooLong: (extra: number) => string
}

const LONGEST_NAME = 120
/** From short service numbers to one with its country and the prefix to call abroad. */
const digits = { least: 3, most: 20 }

export const trimContact = ({ name, phone }: ContactFields): ContactFields => ({
  name: name.trim(),
  phone: phone.trim(),
})

/** Whether it can be a contact. If the number exists is for the person to say. */
export function checkContact(contact: ContactFields, words: ContactWords): ContactErrors {
  const { name, phone } = trimContact(contact)
  const errors: ContactErrors = {}
  if (!name) errors.name = words.name
  else if (name.length > LONGEST_NAME) errors.name = words.tooLong(name.length - LONGEST_NAME)
  const count = phone.replace(/\D/g, '').length
  const looksRight = /^\(?\+?[\d\s().\-/]+$/.test(phone)
  if (!looksRight || count < digits.least || count > digits.most) errors.phone = words.phone
  return errors
}
