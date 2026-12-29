import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Button, Notice } from '@/design-system'
import { draftOf } from '@/domain/draft'
import type { Memory } from '@/domain/memory'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { LoadedMemory } from './LoadedMemory'
import { MemoryForm } from './MemoryForm'
import { useDraft } from './useDraft'

export function EditMemoryScreen({ id }: { id: string }) {
  const { drafts } = useServices()
  const { form: t } = useTexts()
  // What was being written can be read even without a connection.
  const [kept] = useState(() => drafts.get(id)?.original ?? undefined)
  if (kept) return <EditForm memory={kept} />
  return (
    <LoadedMemory id={id} title={t.editTitle} latest>
      {(memory) => <EditForm memory={memory} />}
    </LoadedMemory>
  )
}

function EditForm({ memory }: { memory: Memory }) {
  const router = useRouter()
  const goBack = useGoBack({ pathname: '/memory/[id]', params: { id: memory.id } })
  const { show } = useSnackbar()
  const { form: t } = useTexts()
  const [copy, setCopy] = useState(0)
  const form = useDraft(memory.id, () => draftOf(memory))
  return (
    <MemoryForm
      key={copy}
      title={t.editTitle}
      saveLabel={t.saveChanges}
      form={form}
      onBack={() => {
        if (form.changed) {
          show({ tone: 'warning', message: t.changesKept }, { onNextScreen: true })
        }
        goBack()
      }}
      onSaved={({ saved, lost }) => {
        show(
          lost > 0 ? { tone: 'warning', message: t.photos.lost(lost) } : { tone: 'success', message: t.changesSaved },
          { onNextScreen: true },
        )
        // After a deletion on another device, it is a new memory.
        if (saved.id === memory.id) goBack()
        else router.dismissTo('/')
      }}
    >
      {form.restored && (
        <>
          <Notice
            tone="info"
            icon="edit"
            title={t.changesRestored.title}
            message={t.changesRestored.message}
          />
          <Button
            variant="text"
            label={t.discardChanges}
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
