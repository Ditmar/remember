import { useQueryClient } from '@tanstack/react-query'
import { Linking } from 'react-native'
import { Button, SettingRow } from '@/design-system'
import type { MemoryDocument, Reading } from '@/domain/facts'
import type { Memory } from '@/domain/memory'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { refreshMemory } from '../memories/queries'

/** Its PDF and audio. They are opened by the app that the phone has for them. */
export function DocumentList({ memory: { id, documents }, canEdit }: { memory: Memory; canEdit: boolean }) {
  const { files: t, form } = useTexts()
  const { memories } = useServices()
  const client = useQueryClient()
  const about = ({ pages }: MemoryDocument, reading: Reading | null) =>
    reading?.status === 'waiting' ? t.waiting : reading?.status === 'failed' ? (t.problems[reading.reason ?? ''] ?? t.problems.failed) : pages ? t.pages(pages) : undefined
  // It can be tried again when it was not the fault of the file.
  const isRetryable = ({ reading }: MemoryDocument) => reading?.status === 'failed' && ['failed', 'no_ai'].includes(reading.reason ?? '')
  return documents.map((document) => {
    const name = document.name || form.documents.unnamed
    const helper = about(document, document.reading)
    return [
      <SettingRow
        key={document.id}
        icon={document.kind === 'audio' ? 'microphone' : 'document'}
        title={name}
        {...(helper !== undefined && { helper })}
        onPress={() => void Linking.openURL(document.url).catch(() => {})}
      />,
      canEdit && isRetryable(document) && (
        <Button
          key={`${document.id} again`}
          variant="text"
          label={t.again}
          onPress={() => void memories.readAgain(id, document.id).catch(() => {}).then(() => refreshMemory(client, id))}
        />
      ),
    ]
  })
}
