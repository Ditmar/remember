import type { Storage } from './storage'

/**
 * Browsers have no safe place that scripts cannot read. This one at least
 * belongs to a single tab and disappears when it is closed.
 */
export const secretStorage: Storage = {
  get: async (key) => sessionStorage.getItem(key),
  set: async (key, value) => sessionStorage.setItem(key, value),
  remove: async (key) => sessionStorage.removeItem(key),
}
