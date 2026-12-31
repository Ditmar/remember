import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { getLocales } from 'expo-localization'
import { type ReactNode, useEffect, useState } from 'react'
import { AppState, Platform } from 'react-native'
import { apiUrl } from '@/config'
import { LocaleProvider, Notice, Screen, ThemeProvider, type ThemePreference, useTheme } from '@/design-system'
import { ReminderSync } from '@/features/reminders/ReminderSync'
import { appLanguageOf, languageOf } from '@/language/language'
import { wordsIn } from '@/language/texts'
import { createServices, type Services } from '@/services'
import { createQueryClient, followAppFocus } from '@/ui/queries'
import { ServicesProvider, useSessionState, useTexts } from '@/ui/ServicesProvider'
import { SnackbarProvider } from '@/ui/SnackbarProvider'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold })
  const [start] = useState(prepare)
  const [theme, setTheme] = useState<ThemePreference>()
  // Without the fonts the app still works, with those of the device.
  const ready = (loaded || error !== null) && (theme !== undefined || 'problem' in start)

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  useEffect(() => {
    if ('problem' in start) return
    const { theme, session, reminders, language, flags } = start.services
    void Promise.all([theme.get(), session.start(), reminders.start(), language.start(), flags.start()]).then(([saved]) =>
      setTheme(saved),
    )
    const unfollow = followAppFocus()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      void reminders.refresh()
      void flags.refresh()
    })
    return () => {
      unfollow()
      subscription.remove()
    }
  }, [start])

  if (!ready) return null
  if ('problem' in start) {
    const phone = appLanguageOf(languageOf(getLocales()[0]?.languageTag ?? 'en'))
    return (
      <ThemeProvider>
        <Screen>
          {/* For whoever builds the app, so the message stays in English. */}
          <Notice tone="error" title={wordsIn(phone).notSetUp} message={start.problem} />
        </Screen>
      </ThemeProvider>
    )
  }
  const { services, queryClient } = start
  return (
    <ServicesProvider services={services}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider initialPreference={theme ?? 'system'} onPreferenceChange={services.theme.set}>
          <Localized>
            <SnackbarProvider>
              <Navigation />
            </SnackbarProvider>
          </Localized>
        </ThemeProvider>
      </QueryClientProvider>
    </ServicesProvider>
  )
}

type Start = { services: Services; queryClient: ReturnType<typeof createQueryClient> } | { problem: string }

function prepare(): Start {
  try {
    const services = createServices(apiUrl())
    const queryClient = createQueryClient()
    // Nothing of one account may be left for the next one.
    services.session.subscribe(() => {
      if (services.session.getState().status === 'signedOut') queryClient.clear()
    })
    return { services, queryClient }
  } catch (error) {
    return { problem: error instanceof Error ? error.message : String(error) }
  }
}

/** The components speak the language of the app, and the browser knows which one it is. */
function Localized({ children }: { children: ReactNode }) {
  const { language, locale } = useTexts()
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = language
  }, [language])
  return <LocaleProvider value={locale}>{children}</LocaleProvider>
}

function Navigation() {
  const { scheme, colors } = useTheme()
  const state = useSessionState()
  const signedIn = state.status === 'signedIn'
  const expired = state.status === 'signedOut' && state.expired

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background)
  }, [colors.background])

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn} redirectTo={expired ? 'sign-in' : 'welcome'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="memory/new" />
          <Stack.Screen name="memory/[id]/index" />
          <Stack.Screen name="memory/[id]/edit" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="households" />
          <Stack.Screen name="household/[id]" />
          <Stack.Screen name="things" />
          <Stack.Screen name="thing/[id]" />
          <Stack.Screen name="loans" />
          <Stack.Screen name="company/follow-ups" />
          <Stack.Screen name="company/customers" />
          <Stack.Screen name="company/customer/[id]/index" />
          <Stack.Screen name="company/customer/[id]/edit" />
          <Stack.Screen name="company/customer/[id]/simulator" />
          <Stack.Screen name="company/customer/new" />
          <Stack.Screen name="company/deals" />
          <Stack.Screen name="company/deal/[id]/index" />
          <Stack.Screen name="company/deal/[id]/edit" />
          <Stack.Screen name="company/deal/new" />
          <Stack.Screen name="company/products" />
          <Stack.Screen name="company/report" />
          <Stack.Screen name="company/settings" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
          <Stack.Screen name="welcome" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="verify" />
        </Stack.Protected>
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="catalogue" />
        </Stack.Protected>
        <Stack.Screen name="+not-found" />
      </Stack>
      {signedIn && <ReminderSync owner={state.user.id} />}
    </>
  )
}
