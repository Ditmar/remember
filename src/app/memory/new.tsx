import { useLocalSearchParams } from 'expo-router'
import { NewMemoryScreen } from '@/features/memories/NewMemoryScreen'

export default function NewMemory() {
  const { add } = useLocalSearchParams<{ add?: string }>()
  return <NewMemoryScreen add={add === 'photo' || add === 'date' ? add : undefined} />
}
