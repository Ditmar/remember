import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Button, Notice } from '@/design-system'
import { draftOf } from '@/domain/draft'
import type { Memory } from '@/domain/memory'
import { useServices } from '@/ui/ServicesProvider'
import { useSnackbar } from '@/ui/SnackbarProvider'
import { useGoBack } from '@/ui/useGoBack'
import { LoadedMemory } from './LoadedMemory'
import { MemoryForm } from './MemoryForm'
import { useDraft } from './useDraft'

export function EditMemoryScreen({ id }: { id: string }) {
  const { drafts } = useServices()
  // What was being written can be read even without a connection.
  const [kept] = useState(() => drafts.get(id)?.original ?? undefined)
  if (kept) return <EditForm memory={kept} />
  return (
    <LoadedMemory id={id} title="Edit memory" latest>
      {(memory) => <EditForm memory={memory} />}
    </LoadedMemory>
  )
}

function EditForm({ memory }: { memory: Memory }) {
  const router = useRouter()
  const goBack = useGoBack({ pathname: '/memory/[id]', params: { id: memory.id } })
  const { show } = useSnackbar()
  const [copy, setCopy] = useState(0)
  const form = useDraft(memory.id, () => draftOf(memory))
  return (
    <MemoryForm
      key={copy}
      title="Edit memory"
      saveLabel="Save changes"
      form={form}
      onBack={() => {
        if (form.changed) {
          show(
            { tone: 'warning', message: 'Your changes are not saved yet. They are kept on this device.' },
            { onNextScreen: true },
          )
        }
        goBack()
      }}
      onSaved={(saved) => {
        show({ tone: 'success', message: 'Changes saved.' }, { onNextScreen: true })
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
            title="Your changes are still here"
            message="You did not save them last time. Continue where you left off."
          />
          <Button
            variant="text"
            label="Discard my changes"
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
