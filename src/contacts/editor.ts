import { requireOptionalNativeModule } from 'expo'
import type { Contact, getPermissionsAsync } from 'expo-contacts'
import { Linking, Platform } from 'react-native'
import type { Contacts } from './contacts'

interface NativeContacts {
  Contact?: typeof Contact
  /** Its name on iOS. */
  ContactNext?: typeof Contact
  getPermissionsAsync: typeof getPermissionsAsync
}

/**
 * Null in a development app made before this library was added: there the app
 * works without contacts. Importing the library itself would stop the whole app.
 */
const native = requireOptionalNativeModule<NativeContacts>('ExpoContactsNext')
const form = native?.ContactNext ?? native?.Contact

export const contacts: Contacts = {
  available: typeof form?.presentCreateForm === 'function',

  async create({ name, phone }, { cancel }) {
    const saved = await form!.presentCreateForm(
      // The whole name goes together: where to split it would be a guess.
      { givenName: name, phones: [{ label: 'mobile', number: phone }] },
      { cancelButtonTitle: cancel },
    )
    if (saved === true) return 'saved'
    return (await isBlocked()) ? 'blocked' : 'unconfirmed'
  },

  openSettings: () => Linking.openSettings(),
}

/** Only looks: it never asks. Android needs no permission for this form, so there it is never the reason. */
async function isBlocked(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false
  try {
    return (await native!.getPermissionsAsync()).status === 'denied'
  } catch {
    return false
  }
}
