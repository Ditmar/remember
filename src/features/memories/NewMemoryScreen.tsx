import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Button, Notice } from '@/design-system'
import { emptyDraft } from '@/domain/draft'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { FormTitle, MemoryForm } from './MemoryForm'
import { useDraft } from './useDraft'

export function NewMemoryScreen() {
  const router = useRouter()
  const goBack = useGoBack()
  const { show } = useSnackbar()
  const [copy, setCopy] = useState(0)
  const form = useDraft('new', () => emptyDraft(Crypto.randomUUID()))
  return (
    <MemoryForm
      // The fields start again when the draft is discarded.
      key={copy}
      title="New memory"
      saveLabel="Save memory"
      form={form}
      autoFocus
      onBack={() => {
        if (form.changed) show({ tone: 'success', message: 'Your draft is kept on this device.' }, { onNextScreen: true })
        goBack()
      }}
      onSaved={() => {
        show({ tone: 'success', message: 'Memory saved. You can find it now.' }, { onNextScreen: true })
        router.dismissTo('/')
      }}
    >
      <FormTitle>{'What matters,\nin your words.'}</FormTitle>
      {form.restored && (
        <>
          <Notice tone="info" icon="note" title="Your draft is still here" message="Continue where you left off." />
          <Button
            variant="text"
            label="Discard the draft"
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
