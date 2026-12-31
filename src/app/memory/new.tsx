import { useLocalSearchParams } from 'expo-router'
import { NewMemoryScreen } from '@/features/memories/NewMemoryScreen'

export default function NewMemory() {
  const { add, item } = useLocalSearchParams<{ add?: string; item?: string }>()
  return <NewMemoryScreen add={add === 'photo' || add === 'date' ? add : undefined} item={item} />
}
