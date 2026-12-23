import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  AppHeader,
  Button,
  ConfirmationDialog,
  makeStyles,
  SegmentedControl,
  SettingRow,
  Text,
  type ThemePreference,
  useThemePreference,
} from '@/design-system'
import { ApiError, explain } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useServices, useSessionState } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { ReminderSettings } from '../reminders/ReminderSettings'
import { VoiceSettings } from '../voice/VoiceSettings'

const themes: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export function SettingsScreen() {
  const styles = useStyles()
  const router = useRouter()
  const goBack = useGoBack()
  const state = useSessionState()
  const { voice } = useServices()
  const { preference, setPreference } = useThemePreference()
  return (
    <AppScreen header={<AppHeader variant="back" title="Settings" onBack={goBack} />}>
      <View style={styles.email}>
        <Text variant="label" color="muted">
          Email
        </Text>
        <Text variant="bodyMedium">{state.status === 'signedIn' ? state.user.email : ''}</Text>
      </View>
      <Text variant="section" heading={2} style={styles.section}>
        Reminders
      </Text>
      <ReminderSettings />
      {voice.available && (
        <>
          <Text variant="section" heading={2} style={styles.section}>
            Voice
          </Text>
          <VoiceSettings />
        </>
      )}
      <Text variant="section" heading={2} style={styles.section}>
        Appearance
      </Text>
      <SegmentedControl label="Theme" options={themes} value={preference} onChange={setPreference} />
      <Text variant="auxiliary" color="muted">
        Choose how you want to see your memories. System follows your device.
      </Text>
      <Text variant="section" heading={2} style={styles.section}>
        Account
      </Text>
      <SignOut />
      <DeleteAccount />
      {__DEV__ && <SettingRow title="Component catalogue" helper="Only in development" onPress={() => router.push('/catalogue')} />}
      <Text variant="auxiliary" color="muted">
        RECUERDA · Version {Constants.expoConfig?.version}
      </Text>
    </AppScreen>
  )
}

function SignOut() {
  const { session, drafts } = useServices()
  const [asking, setAsking] = useState(false)
  const signOut = () => void session.signOut()
  return (
    <>
      <SettingRow
        icon="signOut"
        title="Sign out"
        onPress={() => (drafts.isEmpty ? signOut() : setAsking(true))}
      />
      <ConfirmationDialog
        visible={asking}
        title="Sign out and lose your draft?"
        message="What you were writing is not saved yet, and signing out removes it from this device. The memories you saved are safe."
        confirmLabel="Sign out"
        onConfirm={signOut}
        onCancel={() => setAsking(false)}
      />
    </>
  )
}

function DeleteAccount() {
  const { session } = useServices()
  const { show } = useSnackbar()
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function remove() {
    setDeleting(true)
    setProblem(undefined)
    try {
      await session.deleteAccount()
      show({ tone: 'success', message: 'Your account and your memories were deleted.' }, { onNextScreen: true })
    } catch (error) {
      if (error instanceof ApiError) setProblem(`We could not delete it. ${explain(error)}`)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Button variant="dangerText" icon="trash" label="Delete my account" onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title="Delete your account?"
        message="Your account and all your memories will be deleted for good."
        warning={problem ?? 'You cannot undo this.'}
        confirmLabel={deleting ? 'Deleting…' : 'Delete everything'}
        confirming={deleting}
        onConfirm={() => void remove()}
        onCancel={() => {
          setAsking(false)
          setProblem(undefined)
        }}
      />
    </>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  email: {
    gap: spacing[8],
    padding: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  section: { paddingTop: spacing[16] },
}))
