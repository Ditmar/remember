import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard } from 'react-native'
import { Button, Notice } from '@/design-system'
import { emptyDraft } from '@/domain/draft'
import type { Memory } from '@/domain/memory'
import type { Suggestion } from '@/domain/suggestions'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { possibleSuggestion, SuggestionScreen } from '../suggestions/SuggestionScreen'
import { useDestination } from '../spaces/queries'
import { FormTitle, MemoryForm } from './MemoryForm'
import { useDraft } from './useDraft'

/** `customer`: the one of the company that it is about. `add`: what it starts with, when it is opened from its button. `item`: the thing that it is about. */
export function NewMemoryScreen({ add, item, customer }: { add?: 'photo' | 'date' | undefined; item?: string | undefined; customer?: string | undefined }) {
  const router = useRouter()
  const goBack = useGoBack()
  const { contacts } = useServices()
  const { show } = useSnackbar()
  const { form: t } = useTexts()
  const [copy, setCopy] = useState(0)
  const space = useDestination()
  const form = useDraft('new', () => emptyDraft(Crypto.randomUUID(), { space, ...(item && { item }), ...(customer && { customerId: customer, pending: true }) }))
  /** Something to offer once it is saved. It is never kept on the device. */
  const [offer, setOffer] = useState<{ memory: Memory; suggestion: Suggestion } | null>(null)
  const finish = () => router.dismissTo('/')

  if (offer) return <SuggestionScreen {...offer} onDone={finish} />
  return (
    <MemoryForm
      // The fields start again when the draft is discarded.
      key={copy}
      title={t.newTitle}
      saveLabel={t.save}
      form={form}
      autoFocus={!add}
      add={copy === 0 ? add : undefined}
      onBack={() => {
        if (form.changed) show({ tone: 'success', message: t.draftKept }, { onNextScreen: true })
        goBack()
      }}
      onSaved={({ saved, lost, suggestions }) => {
        const suggestion = possibleSuggestion(suggestions, saved, contacts)
        show(
          lost > 0 ? { tone: 'warning', message: t.photos.lost(lost) } : { tone: 'success', message: t.saved },
          { onNextScreen: !suggestion },
        )
        if (!suggestion) return finish()
        Keyboard.dismiss()
        setOffer({ memory: saved, suggestion })
      }}
    >
      <FormTitle>{t.heading}</FormTitle>
      {form.restored && (
        <>
          <Notice tone="info" icon="note" title={t.draftRestored.title} message={t.draftRestored.message} />
          <Button
            variant="text"
            label={t.discardDraft}
            onPress={() => {
              form.discard()
              setCopy(copy + 1)
            }}
          />
        </>
      )}
    </MemoryForm>
  )
}
