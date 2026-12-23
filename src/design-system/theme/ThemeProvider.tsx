import { createContext, type ReactNode, use, useMemo, useState } from 'react'
import { StyleSheet, useColorScheme } from 'react-native'
import { type Theme, themes } from './theme'

export type ThemePreference = 'light' | 'dark' | 'system'

interface ThemeContextValue {
  theme: Theme
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

interface ThemeProviderProps {
  children: ReactNode
  /** Follows the device unless the person chooses otherwise. */
  initialPreference?: ThemePreference
  /** To remember the choice. */
  onPreferenceChange?: (preference: ThemePreference) => void
}

export function ThemeProvider({ children, initialPreference = 'system', onPreferenceChange }: ThemeProviderProps) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light'
  const [preference, setPreferenceState] = useState(initialPreference)
  const theme = themes[preference === 'system' ? system : preference]
  const value = useMemo(() => {
    const setPreference = (next: ThemePreference) => {
      setPreferenceState(next)
      onPreferenceChange?.(next)
    }
    return { theme, preference, setPreference }
  }, [theme, preference, onPreferenceChange])
  return <ThemeContext value={value}>{children}</ThemeContext>
}

function useThemeContext(): ThemeContextValue {
  const value = use(ThemeContext)
  if (!value) throw new Error('Wrap the app in <ThemeProvider>.')
  return value
}

export const useTheme = (): Theme => useThemeContext().theme

/** The choice between light, dark and system, for the settings screen. */
export function useThemePreference() {
  const { preference, setPreference } = useThemeContext()
  return { preference, setPreference }
}

type NamedStyles = Parameters<typeof StyleSheet.create>[0]

/** Creates a hook with styles that follow the theme. Each theme is computed once. */
export function makeStyles<T extends NamedStyles>(create: (theme: Theme) => T & NamedStyles) {
  const cache = new Map<Theme, Readonly<T>>()
  return function useStyles(): Readonly<T> {
    const theme = useTheme()
    let styles = cache.get(theme)
    if (!styles) {
      styles = StyleSheet.create(create(theme))
      cache.set(theme, styles)
    }
    return styles
  }
}
