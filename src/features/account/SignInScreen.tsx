import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'
import { AppHeader, Button, Notice, Text, TextField } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useSessionState } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'

const INVALID = 'Check the address. It should look like name@example.com.'

export function SignInScreen() {
  const router = useRouter()
  const goBack = useGoBack('/welcome')
  const { session, flags } = useServices()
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
      setError(INVALID)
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
      if (hasCode(failure, 'invalid_input')) setError(INVALID)
      else setProblem(explain(failure))
    } finally {
      setSending(false)
    }
  }

  const [label, busyLabel] = verifies ? ['Send code', 'Sending the code…'] : ['Continue', 'Signing in…']
  const hint = verifies ? 'We will send you a 6-digit code.' : 'Check that it is right: you will sign in with it.'
  return (
    <AppScreen
      header={<AppHeader variant="back" title="Sign in" onBack={goBack} />}
      footer={
        <>
          {problem !== undefined && <Notice tone="error" title={verifies ? 'We could not send the code' : 'We could not sign you in'} message={problem} />}
          <Button label={sending ? busyLabel : label} onPress={() => void send()} loading={sending} />
        </>
      }
    >
      {expired ? (
        <Notice
          tone="warning"
          title="Sign in again"
          message={`Your session ended. ${verifies ? 'We will send you a new code to continue.' : 'Write your email to continue.'}`}
        />
      ) : (
        <>
          <Text variant="title" heading={2}>
            Welcome to RECUERDA
          </Text>
          <Text color="muted">Sign in with your email, without passwords.</Text>
        </>
      )}
      <TextField
        ref={field}
        label="Email"
        placeholder="name@example.com"
        helper={`${hint}${expired ? '' : ' If it is your first time, it also creates your account.'}`}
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
        <Notice tone="info" icon="note" title="Nothing is lost" message="If you were writing, your draft is kept on this device." />
      ) : (
        <Notice
          tone="info"
          title="A place for what matters"
          message="Your memories are saved in your account, so that you can come back to them."
        />
      )}
    </AppScreen>
  )
}
