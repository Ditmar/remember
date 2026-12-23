import { type ReactNode, useRef } from 'react'
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { makeStyles } from '../theme/ThemeProvider'

interface DialogProps {
  visible: boolean
  title: string
  /** `alertdialog` interrupts to ask something that matters. */
  role?: 'dialog' | 'alertdialog'
  /** Read first by screen readers. */
  text: ReactNode
  children: ReactNode
  onRequestClose: () => void
}

/** The window over the screen, shared by the confirmation and the pickers. */
export function Dialog({ visible, title, role = 'dialog', text, children, onRequestClose }: DialogProps) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const intro = useRef<ViewInstance>(null)
  return (
    <Modal
      {...(Platform.OS === 'web' && { 'aria-label': title })}
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
      onShow={() => {
        // Browsers move the focus into the dialog by themselves.
        if (Platform.OS !== 'web' && intro.current) AccessibilityInfo.sendAccessibilityEvent(intro.current, 'focus')
      }}
    >
      <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        {/* On the web, Modal already is the dialog. */}
        <View {...(Platform.OS !== 'web' && { role, 'aria-modal': true, 'aria-label': title })} style={styles.card}>
          <ScrollView contentContainerStyle={styles.content} bounces={false} keyboardShouldPersistTaps="handled">
            <View ref={intro} accessible={Platform.OS !== 'web'} style={styles.text}>
              {text}
            </View>
            {children}
          </ScrollView>
        </View>
        {/* After the card, because browsers give the focus to the first control of the dialog. */}
        <Pressable
          accessible={false}
          focusable={false}
          tabIndex={-1}
          aria-hidden
          onPress={onRequestClose}
          style={[StyleSheet.absoluteFill, styles.overlay]}
        />
      </View>
    </Modal>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing[20] },
  overlay: { backgroundColor: colors.overlay },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '100%',
    zIndex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.navigation,
    overflow: 'hidden',
  },
  content: { padding: spacing[20], gap: spacing[16] },
  text: { gap: spacing[16] },
}))
