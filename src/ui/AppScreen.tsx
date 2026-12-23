import { useIsFocused } from 'expo-router'
import { type ReactNode, useEffect, useRef } from 'react'
import { Platform, StyleSheet, View, type ViewInstance } from 'react-native'
import { type Destination, Screen, type ScreenProps, Snackbar } from '@/design-system'
import { MainNavigation } from './MainNavigation'
import { useSnackbar } from './SnackbarProvider'

interface AppScreenProps extends Omit<ScreenProps, 'navigation'> {
  /** Only on the three main screens. */
  tab?: Destination
  children: ReactNode
}

/** A screen of the app: adds the messages, the main navigation and the focus for screen readers. */
export function AppScreen({ tab, footer, ...props }: AppScreenProps) {
  const root = useRef<ViewInstance>(null)
  const focused = useIsFocused()
  const { shown } = useSnackbar()
  useEffect(() => (focused ? enterScreen(root.current) : undefined), [focused])

  const message = focused && shown && (
    <Snackbar
      key={shown.id}
      tone={shown.tone}
      message={shown.message}
      {...(shown.action && { action: shown.action })}
    />
  )
  return (
    <View ref={root} style={styles.fill}>
      <Screen
        {...props}
        footer={
          (message || footer) && (
            <>
              {message}
              {footer}
            </>
          )
        }
        navigation={tab && <MainNavigation current={tab} />}
      />
    </View>
  )
}

/**
 * Phones do this by themselves. In a browser the focus would stay on a screen
 * that is gone, and the tab would not say where the person is.
 */
function enterScreen(root: unknown) {
  if (Platform.OS !== 'web') return
  const timer = setTimeout(() => {
    const screen = root as HTMLElement | null
    const heading = screen?.querySelector<HTMLElement>('h1')
    if (!screen || !heading) return
    const title = heading.textContent ?? ''
    document.title = /^recuerda$/i.test(title) ? 'Recuerda' : `${title} · Recuerda`
    // A field that is ready to write in keeps the focus.
    if (screen.contains(document.activeElement)) return
    heading.tabIndex = -1
    heading.style.outline = 'none'
    heading.focus({ preventScroll: true })
  }, 50)
  return () => clearTimeout(timer)
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
