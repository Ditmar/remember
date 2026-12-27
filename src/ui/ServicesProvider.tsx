import { createContext, type ReactNode, use, useSyncExternalStore } from 'react'
import type { Flag } from '@/flags/flags'
import type { Texts } from '@/language/texts'
import type { Services } from '@/services'
import type { SessionState } from '@/session/session'

const ServicesContext = createContext<Services | null>(null)

export function ServicesProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext value={services}>{children}</ServicesContext>
}

export function useServices(): Services {
  const services = use(ServicesContext)
  if (!services) throw new Error('Wrap the app in <ServicesProvider>.')
  return services
}

/** Whether a feature is on. The screen follows the changes. */
export function useFlag(flag: Flag): boolean {
  const { flags } = useServices()
  const isOn = () => flags.isOn(flag)
  return useSyncExternalStore(flags.subscribe, isOn, isOn)
}

/** What the screens say, in the language of the app. They follow its changes. */
export function useTexts(): Texts {
  const { language } = useServices()
  return useSyncExternalStore(language.subscribe, language.texts, language.texts)
}

export function useSessionState(): SessionState {
  const { session } = useServices()
  return useSyncExternalStore(session.subscribe, session.getState, session.getState)
}
