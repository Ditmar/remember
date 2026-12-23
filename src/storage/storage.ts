import AsyncStorage from '@react-native-async-storage/async-storage'

/** Where the app keeps small things between sessions. */
export interface Storage {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

/** Not encrypted: for drafts and preferences, never for tokens. */
export const deviceStorage: Storage = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
  remove: (key) => AsyncStorage.removeItem(key),
}
