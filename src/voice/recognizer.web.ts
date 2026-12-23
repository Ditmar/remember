import type { Recognizer } from './voice'

/** Browsers send the voice to other companies, or do not do it at all, so on the web people write. */
export const recognizer: Recognizer = {
  available: false,
  allow: async () => false,
  openSettings: async () => {},
  locales: async () => ({ phone: [], offline: [], online: [] }),
  start: (_, { onEnd }) => onEnd('failed'),
  stop: () => {},
  cancel: () => {},
}
