import { Redirect } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'
import { AppHeader, Button, CodeField, Notice, Text } from '@/design-system'
import { explain, hasCode } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useServices, useSessionState } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'

export function VerifyScreen() {
  const goBack = useGoBack('/sign-in')
  const { session } = useServices()
  const state = useSessionState()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [problem, setProblem] = useState<{ title: string; message: string }>()
  const [resent, setResent] = useState(false)
  const [busy, setBusy] = useState<'verifying' | 'sending' | null>(null)
  const field = useRef<TextInputInstance>(null)
  const pending = state.status === 'signedOut' ? state.code : null
  const wait = useSecondsUntil(pending?.resendAt ?? 0)

  // While the code is checked the field cannot be used, and loses the focus.
  useEffect(() => {
    if (busy === null && error !== undefined) field.current?.focus()
  }, [busy, error])

  // The app was opened right here, or a moment ago the session started.
  if (!pending || state.status !== 'signedOut') return state.status === 'signedOut' ? <Redirect href="/sign-in" /> : null
  const { email } = state

  async function verify(digits: string) {
    if (busy) return
    setProblem(undefined)
    setResent(false)
    if (digits.length < 6) return setError('Write the 6 digits.')
    setBusy('verifying')
    try {
      await session.signIn(digits)
    } catch (failure) {
      if (hasCode(failure, 'invalid_code')) {
        setError('That code is not right, or it has expired. Check the last email you received.')
      } else {
        setProblem({ title: 'We could not check the code', message: explain(failure) })
      }
      setBusy(null)
    }
  }

  async function resend() {
    if (busy) return
    setProblem(undefined)
    setResent(false)
    setBusy('sending')
    try {
      await session.requestCode(email)
      setCode('')
      setError(undefined)
      setResent(true)
    } catch (failure) {
      setProblem({ title: 'We could not send another code', message: explain(failure) })
    }
    setBusy(null)
  }

  return (
    <AppScreen
      header={<AppHeader variant="back" title="Check your email" onBack={goBack} />}
      footer={
        <>
          {problem && <Notice tone="error" {...problem} />}
          <Button
            label={busy === 'verifying' ? 'Checking the code…' : 'Continue'}
            onPress={() => void verify(code)}
            loading={busy === 'verifying'}
            disabled={busy === 'sending'}
          />
        </>
      }
    >
      <Text color="muted">
        We sent an access code to <Text variant="bodyStrong">{email}</Text>
      </Text>
      <CodeField
        ref={field}
        value={code}
        onChangeText={(digits) => {
          setCode(digits)
          setError(undefined)
        }}
        onComplete={(digits) => void verify(digits)}
        {...(error !== undefined && { error })}
        disabled={busy !== null}
        autoFocus
      />
      {resent && <Notice tone="success" title="We sent you another code" message="The previous one no longer works here." />}
      <Button
        variant="text"
        label={busy === 'sending' ? 'Sending…' : wait > 0 ? `Resend code in ${wait} s` : 'Resend code'}
        onPress={() => void resend()}
        loading={busy === 'sending'}
        disabled={wait > 0 || busy === 'verifying'}
      />
      <Button variant="text" label="Change email" onPress={goBack} disabled={busy !== null} />
    </AppScreen>
  )
}

function useSecondsUntil(time: number): number {
  const [now, setNow] = useState(() => Date.now())
  const left = Math.max(0, Math.ceil((time - now) / 1000))
  useEffect(() => {
    if (time <= Date.now()) return
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= time) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [time])
  return left
}
