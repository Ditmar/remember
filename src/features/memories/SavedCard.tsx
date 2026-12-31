import { useRouter } from 'expo-router'
import { MemoryCard } from '@/design-system'
import type { Memory } from '@/domain/memory'
import { useTexts } from '@/ui/ServicesProvider'

interface SavedCardProps {
  memory: Memory
  now: Date
  compact?: boolean
}

export function SavedCard({ memory: { id, text, photos, createdAt }, now, compact = false }: SavedCardProps) {
  const router = useRouter()
  const { dates } = useTexts()
  return (
    <MemoryCard
      compact={compact}
      text={text}
      savedAt={dates.formatSaved(new Date(createdAt), now)}
      {...(photos[0] && { photo: { uri: photos[0].url } })}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
    />
  )
}
