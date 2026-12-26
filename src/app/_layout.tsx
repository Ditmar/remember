import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { apiUrl } from '@/config'
import { Notice, Screen, ThemeProvider, type ThemePreference, useTheme } from '@/design-system'
import { ReminderSync } from '@/features/reminders/ReminderSync'
import { createServices, type Services } from '@/services'
import { createQueryClient, followAppFocus } from '@/ui/queries'
import { ServicesProvider, useSessionState } from '@/ui/ServicesProvider'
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
    return (
      <ThemeProvider>
        <Screen>
          <Notice tone="error" title="This app is not set up" message={start.problem} />
        </Screen>
      </ThemeProvider>
    )
  }
  const { services, queryClient } = start
  return (
    <ServicesProvider services={services}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider initialPreference={theme ?? 'system'} onPreferenceChange={services.theme.set}>
          <SnackbarProvider>
            <Navigation />
          </SnackbarProvider>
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
          <Stack.Screen name="settings" />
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
