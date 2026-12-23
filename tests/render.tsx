import { render } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider, type ThemePreference } from '@/design-system'

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

export function renderInApp(ui: ReactElement, theme: ThemePreference = 'light') {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider initialPreference={theme}>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  )
}
