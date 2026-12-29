import * as Crypto from 'expo-crypto'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Button, Notice } from '@/design-system'
import { emptyDraft } from '@/domain/draft'
import { useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { FormTitle, MemoryForm } from './MemoryForm'
import { useDraft } from './useDraft'

/** `add`: what it starts with, when it is opened from its button. */
export function NewMemoryScreen({ add }: { add?: 'photo' | 'date' | undefined }) {
  const router = useRouter()
  const goBack = useGoBack()
  const { show } = useSnackbar()
  const { form: t } = useTexts()
  const [copy, setCopy] = useState(0)
  const form = useDraft('new', () => emptyDraft(Crypto.randomUUID()))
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
      onSaved={(_, lost) => {
        show(
          lost > 0 ? { tone: 'warning', message: t.photos.lost(lost) } : { tone: 'success', message: t.saved },
          { onNextScreen: true },
        )
        router.dismissTo('/')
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
