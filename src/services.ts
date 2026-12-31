import { getCalendars, getLocales } from 'expo-localization'
import type { ThemePreference } from '@/design-system'
import { AccountApi } from './api/account'
import { ChatApi } from './api/chat'
import { createHttp } from './api/http'
import { CompaniesApi } from './api/companies'
import { MemoriesApi } from './api/memories'
import { contacts } from './contacts/editor'
import { Flags } from './flags/flags'
import { Language } from './language/language'
import { photos } from './photos/photos'
import { phone } from './reminders/phone'
import { Reminders } from './reminders/reminders'
import { ServerAlerts } from './reminders/serverAlerts'
import { SimulatorApi } from './api/simulator'
import { SpacesApi } from './api/spaces'
import { documents } from './files/documents'
import { CurrentSpace } from './spaces/currentSpace'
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
  const flags = new Flags(http, deviceStorage)
  const drafts = new Drafts(deviceStorage)
  const language = new Language(
    deviceStorage,
    () => getLocales().map(({ languageTag }) => languageTag),
    () => getCalendars()[0] ?? {},
  )
  const reminders = new Reminders(phone, deviceStorage, () => language.texts().reminders.alert)
  language.subscribe(reminders.rewrite)
  const serverAlerts: ServerAlerts = new ServerAlerts({
    send: (request) => session.send(request),
    storage: deviceStorage,
    address: phone.address,
    isWanted: () => flags.isOn('serverNotifications') && reminders.getStatus() === 'on',
    language: language.appLanguage,
    timeZone: () => getCalendars()[0]?.timeZone ?? null,
  })
  const currentSpace = new CurrentSpace(deviceStorage)
  const session: Session = new Session({
    http,
    account: new AccountApi(http),
    secrets: secretStorage,
    kept: [drafts, reminders, serverAlerts, currentSpace],
  })
  return {
    flags,
    session,
    drafts,
    reminders,
    serverAlerts,
    language,
    voice: new Voice(recognizer, language),
    photos,
    documents,
    currentSpace,
    spaces: new SpacesApi(session.send),
    companies: new CompaniesApi(session.send),
    simulator: new SimulatorApi(session.send),
    chat: new ChatApi(session.send, { app: language.appLanguage, written: language.code, timeZone: () => getCalendars()[0]?.timeZone ?? 'UTC' }),
    contacts,
    memories: new MemoriesApi(
      session.send,
      language.code,
      () => (flags.isOn('suggestions') ? { region: getLocales()[0]?.regionCode ?? null } : null),
      () => flags.isOn('mentionedDates'),
      () => getCalendars()[0]?.timeZone ?? 'UTC',
    ),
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
