import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardOpen } from '../../internal/useKeyboardOpen'
import { makeStyles } from '../../theme/ThemeProvider'

export interface ScreenProps {
  header?: ReactNode
  children: ReactNode
  /** Stays above the keyboard: the main action or the snackbar. */
  footer?: ReactNode
  /** Hidden while the keyboard is open: what is being written matters more. */
  navigation?: ReactNode
  /** Turn it off when the content is a list that scrolls by itself. */
  scroll?: boolean
}

/** The frame of every screen: margins, safe areas, keyboard and scrolling. */
export function Screen({ header, children, footer, navigation, scroll = true }: ScreenProps) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const typing = useKeyboardOpen()
  // The keyboard covers the bottom safe area, and some Android phones count the keyboard as part of it.
  const bottom = typing ? 16 : Math.max(insets.bottom, 16)
  return (
    // Not 'height': on Android it can count the keyboard twice, when the suggestions change its size.
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top }]}>
        {header && <View style={styles.header}>{header}</View>}
        {scroll ? (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={[styles.content, !footer && !navigation && { paddingBottom: bottom }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
        {footer && (
          // With very large text it scrolls, so that it never covers the screen.
          <ScrollView
            style={styles.footer}
            contentContainerStyle={[styles.footerContent, !navigation && { paddingBottom: bottom }]}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {footer}
          </ScrollView>
        )}
      </View>
      {navigation && !typing && (
        <View style={[styles.navigation, { paddingBottom: bottom }]}>
          <View style={styles.navigationContent}>{navigation}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  )
}

const useStyles = makeStyles(({ colors, spacing, sizes }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  // On a tablet or a computer the content keeps a comfortable width.
  column: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  fill: { flex: 1 },
  header: { paddingHorizontal: sizes.gutter, paddingVertical: spacing[8] },
  content: { paddingHorizontal: sizes.gutter, paddingTop: spacing[12], paddingBottom: spacing[24], gap: spacing[16] },
  footer: { flexGrow: 0, flexShrink: 0, maxHeight: '60%' },
  footerContent: { paddingHorizontal: sizes.gutter, paddingTop: spacing[12], gap: spacing[12] },
  // From side to side, also on a tablet, where only its content keeps the width.
  navigation: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  navigationContent: { width: '100%', maxWidth: 600, alignSelf: 'center' },
}))
