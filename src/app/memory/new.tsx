import { useLocalSearchParams } from 'expo-router'
import { NewMemoryScreen } from '@/features/memories/NewMemoryScreen'

export default function NewMemory() {
  const { item, customer } = useLocalSearchParams<{ item?: string; customer?: string }>()
  return <NewMemoryScreen item={item} customer={customer} />
}
