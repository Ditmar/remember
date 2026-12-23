import type { ThemePreference } from '@/design-system'
import { AccountApi } from './api/account'
import { createHttp } from './api/http'
import { MemoriesApi } from './api/memories'
import { phone } from './reminders/phone'
import { Reminders } from './reminders/reminders'
import { Session } from './session/session'
import { Drafts } from './storage/drafts'
import { secretStorage } from './storage/secrets'
import { deviceStorage } from './storage/storage'
import { recognizer } from './voice/recognizer'
import { Voice } from './voice/voice'

const THEME = 'recuerda.theme'
const themes: ThemePreference[] = ['light', 'dark', 'system']

export type Services = ReturnType<typeof createServices>

/** The only place that chooses which storage and which API are used. */
export function createServices(baseUrl: string) {
  const http = createHttp({ baseUrl })
  const drafts = new Drafts(deviceStorage)
  const reminders = new Reminders(phone, deviceStorage)
  const session = new Session({
    http,
    account: new AccountApi(http),
    secrets: secretStorage,
    kept: [drafts, reminders],
  })
  return {
    session,
    drafts,
    reminders,
    voice: new Voice(recognizer, deviceStorage),
    memories: new MemoriesApi(session.send),
    theme: {
      async get(): Promise<ThemePreference> {
        const saved = await deviceStorage.get(THEME).catch(() => null)
        return themes.find((theme) => theme === saved) ?? 'system'
      },
      set(theme: ThemePreference): void {
        deviceStorage.set(THEME, theme).catch(() => {})
      },
    },
  }
}
