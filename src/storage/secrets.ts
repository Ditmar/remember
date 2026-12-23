import * as SecureStore from 'expo-secure-store'
import type { Storage } from './storage'

/** For the tokens: the Keychain on iOS and the Keystore on Android. */
export const secretStorage: Storage = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) =>
    SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  remove: (key) => SecureStore.deleteItemAsync(key),
}
