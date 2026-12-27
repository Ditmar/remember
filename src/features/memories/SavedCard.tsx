import { useRouter } from 'expo-router'
import { MemoryCard } from '@/design-system'
import type { Memory } from '@/domain/memory'
import { useTexts } from '@/ui/ServicesProvider'

export function SavedCard({ memory: { id, text, photos, createdAt }, now }: { memory: Memory; now: Date }) {
  const router = useRouter()
  const { dates } = useTexts()
  return (
    <MemoryCard
      text={text}
      savedAt={dates.formatSaved(new Date(createdAt), now)}
      {...(photos[0] && { photo: { uri: photos[0].url } })}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
    />
  )
}
