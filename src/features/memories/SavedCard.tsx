import { useRouter } from 'expo-router'
import { MemoryCard } from '@/design-system'
import { formatSaved } from '@/domain/dates'
import type { Memory } from '@/domain/memory'

export function SavedCard({ memory: { id, text, createdAt }, now }: { memory: Memory; now: Date }) {
  const router = useRouter()
  return (
    <MemoryCard
      text={text}
      savedAt={formatSaved(new Date(createdAt), now)}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
    />
  )
}
