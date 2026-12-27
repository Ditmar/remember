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
import { useServices, useSessionState, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { ReminderSettings } from '../reminders/ReminderSettings'
import { LanguageSettings } from './LanguageSettings'

const themes: ThemePreference[] = ['light', 'dark', 'system']

export function SettingsScreen() {
  const styles = useStyles()
  const router = useRouter()
  const goBack = useGoBack()
  const state = useSessionState()
  const { preference, setPreference } = useThemePreference()
  const { settings: t } = useTexts()
  return (
    <AppScreen header={<AppHeader variant="back" title={t.title} onBack={goBack} />}>
      <View style={styles.email}>
        <Text variant="label" color="muted">
          {t.email}
        </Text>
        <Text variant="bodyMedium">{state.status === 'signedIn' ? state.user.email : ''}</Text>
      </View>
      <Text variant="section" heading={2} style={styles.section}>
        {t.reminders}
      </Text>
      <ReminderSettings />
      <Text variant="section" heading={2} style={styles.section}>
        {t.language}
      </Text>
      <LanguageSettings />
      <Text variant="section" heading={2} style={styles.section}>
        {t.appearance}
      </Text>
      <SegmentedControl
        label={t.theme}
        options={themes.map((theme) => ({ value: theme, label: t.themes[theme] }))}
        value={preference}
        onChange={setPreference}
      />
      <Text variant="auxiliary" color="muted">
        {t.themeHint}
      </Text>
      <Text variant="section" heading={2} style={styles.section}>
        {t.account}
      </Text>
      <SignOut />
      <DeleteAccount />
      {__DEV__ && <SettingRow title={t.catalogue} helper={t.onlyInDevelopment} onPress={() => router.push('/catalogue')} />}
      <Text variant="auxiliary" color="muted">
        {t.version(Constants.expoConfig?.version ?? '')}
      </Text>
    </AppScreen>
  )
}

function SignOut() {
  const { session, drafts } = useServices()
  const { settings: t } = useTexts()
  const [asking, setAsking] = useState(false)
  const signOut = () => void session.signOut()
  return (
    <>
      <SettingRow
        icon="signOut"
        title={t.signOut}
        onPress={() => (drafts.isEmpty ? signOut() : setAsking(true))}
      />
      <ConfirmationDialog
        visible={asking}
        title={t.loseDraft}
        message={t.loseDraftMessage}
        confirmLabel={t.signOut}
        onConfirm={signOut}
        onCancel={() => setAsking(false)}
      />
    </>
  )
}

function DeleteAccount() {
  const { session } = useServices()
  const { show } = useSnackbar()
  const { settings: t, errors } = useTexts()
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function remove() {
    setDeleting(true)
    setProblem(undefined)
    try {
      await session.deleteAccount()
      show({ tone: 'success', message: t.accountDeleted }, { onNextScreen: true })
    } catch (error) {
      if (error instanceof ApiError) setProblem(`${t.notDeleted} ${explain(error, errors)}`)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Button variant="dangerText" icon="trash" label={t.deleteAccount} onPress={() => setAsking(true)} />
      <ConfirmationDialog
        visible={asking}
        title={t.confirmDelete}
        message={t.deleteMessage}
        warning={problem ?? t.noUndo}
        confirmLabel={deleting ? t.deleting : t.deleteEverything}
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
