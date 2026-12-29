import { useRef, useState } from 'react'
import { Keyboard, type TextInputInstance } from 'react-native'
import { Button, Notice, SuggestionCard, TextField } from '@/design-system'
import type { ContactOutcome } from '@/contacts/contacts'
import { checkContact, type ContactErrors, type ContactFields, trimContact } from '@/domain/contact'
import type { ContactSuggestion } from '@/domain/suggestions'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useOnScreen } from '@/ui/useOnScreen'

interface ContactCardProps {
  suggestion: ContactSuggestion
  /** It was saved or dismissed. */
  onDone: () => void
}

/** Opens the form of the phone with what the card shows, and only says that it was saved if the phone does. */
export function ContactCard({ suggestion, onDone }: ContactCardProps) {
  const { contacts } = useServices()
  const { suggestions, form, system } = useTexts()
  const t = suggestions.contact
  const { show } = useSnackbar()
  const onScreen = useOnScreen()
  const [contact, setContact] = useState<ContactFields>({ name: suggestion.name, phone: suggestion.phone })
  const [errors, setErrors] = useState<ContactErrors>({})
  const [opening, setOpening] = useState(false)
  const [result, setResult] = useState<Exclude<ContactOutcome, 'saved'> | 'failed' | null>(null)
  /** Known at once, unlike the state: a second press can come before the button is drawn again. */
  const busy = useRef(false)
  const name = useRef<TextInputInstance>(null)
  const phone = useRef<TextInputInstance>(null)

  function change(field: keyof ContactFields, value: string) {
    setContact({ ...contact, [field]: value })
    setErrors({ ...errors, [field]: undefined })
    setResult(null)
  }

  async function save() {
    if (busy.current) return
    const found = checkContact(contact, { ...t.check, tooLong: form.check.tooLong })
    setErrors(found)
    if (found.name ?? found.phone) return (found.name ? name : phone).current?.focus()
    busy.current = true
    Keyboard.dismiss()
    setResult(null)
    setOpening(true)
    const outcome = await contacts.create(trimContact(contact), { cancel: system.cancel }).catch(() => 'failed' as const)
    if (!onScreen.current) return
    if (outcome === 'saved') {
      show({ tone: 'success', message: t.saved }, { onNextScreen: true })
      return onDone()
    }
    busy.current = false
    setOpening(false)
    setResult(outcome)
  }

  const closed = result === 'unconfirmed'
  return (
    <SuggestionCard icon="person" title={t.title} message={t.message}>
      <TextField
        ref={name}
        label={t.name}
        value={contact.name}
        onChangeText={(value) => change('name', value)}
        {...(errors.name !== undefined && { error: errors.name })}
        disabled={opening}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="off"
      />
      <TextField
        ref={phone}
        label={t.phone}
        value={contact.phone}
        onChangeText={(value) => change('phone', value)}
        {...(errors.phone !== undefined && { error: errors.phone })}
        disabled={opening}
        keyboardType="phone-pad"
        autoComplete="off"
      />
      {result === 'unconfirmed' && (
        <Notice tone="warning" title={t.unconfirmed.title} message={t.unconfirmed.message} />
      )}
      {result === 'failed' && <Notice tone="error" title={t.failed.title} message={t.failed.message} />}
      {result === 'blocked' && (
        <>
          <Notice tone="warning" title={t.blocked.title} message={t.blocked.message} />
          <Button
            variant="text"
            label={t.blocked.action}
            onPress={() => void contacts.openSettings().catch(() => {})}
          />
        </>
      )}
      {closed ? (
        <>
          <Button label={t.done} onPress={onDone} />
          <Button variant="text" label={t.again} onPress={() => void save()} />
        </>
      ) : (
        <>
          <Button label={opening ? t.opening : t.save} onPress={() => void save()} loading={opening} />
          {/* Also while it opens, so that nobody is left waiting if the phone never answers. */}
          <Button variant="text" label={t.dismiss} onPress={onDone} />
        </>
      )}
    </SuggestionCard>
  )
}
