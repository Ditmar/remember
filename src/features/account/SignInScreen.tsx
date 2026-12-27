import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'
import { AppHeader, Button, Notice, Text, TextField } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useSessionState, useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'

export function SignInScreen() {
  const router = useRouter()
  const goBack = useGoBack('/welcome')
  const { session, flags } = useServices()
  const { signIn: t, errors } = useTexts()
  const verifies = useFlag('emailVerification')
  const state = useSessionState()
  const known = state.status === 'signedOut' ? state : null
  const expired = known?.expired === true
  const [email, setEmail] = useState(known?.email ?? '')
  const [error, setError] = useState<string>()
  const [problem, setProblem] = useState<string>()
  const [sending, setSending] = useState(false)
  const field = useRef<TextInputInstance>(null)

  async function send() {
    if (sending) return
    setProblem(undefined)
    const address = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError(t.invalid)
      field.current?.focus()
      return
    }
    setSending(true)
    try {
      // It may have changed since the app was opened.
      await flags.refresh()
      if (!flags.isOn('emailVerification') && (await session.signInWithoutCode(address))) return
      await session.requestCode(address)
      router.push('/verify')
    } catch (failure) {
      if (hasCode(failure, 'invalid_input')) setError(t.invalid)
      else setProblem(explain(failure, errors))
    } finally {
      setSending(false)
    }
  }

  const [label, busyLabel] = verifies ? [t.send, t.sending] : [t.continue, t.signingIn]
  const hint = verifies ? t.willSend : t.checkIt
  return (
    <AppScreen
      header={<AppHeader variant="back" title={t.title} onBack={goBack} />}
      footer={
        <>
          {problem !== undefined && <Notice tone="error" title={verifies ? t.notSent : t.notSignedIn} message={problem} />}
          <Button label={sending ? busyLabel : label} onPress={() => void send()} loading={sending} />
        </>
      }
    >
      {expired ? (
        <Notice
          tone="warning"
          title={t.again}
          message={`${t.ended} ${verifies ? t.newCode : t.writeEmail}`}
        />
      ) : (
        <>
          <Text variant="title" heading={2}>
            {t.welcome}
          </Text>
          <Text color="muted">{t.intro}</Text>
        </>
      )}
      <TextField
        ref={field}
        label={t.email}
        placeholder={t.placeholder}
        helper={expired ? hint : `${hint} ${t.createsAccount}`}
        value={email}
        onChangeText={(value) => {
          setEmail(value)
          setError(undefined)
        }}
        onSubmitEditing={() => void send()}
        {...(error !== undefined && { error })}
        disabled={sending}
        inputMode="email"
        autoComplete="email"
        textContentType="emailAddress"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint={verifies ? 'send' : 'go'}
      />
      {expired ? (
        <Notice tone="info" icon="note" title={t.kept.title} message={t.kept.message} />
      ) : (
        <Notice tone="info" title={t.place.title} message={t.place.message} />
      )}
    </AppScreen>
  )
}
