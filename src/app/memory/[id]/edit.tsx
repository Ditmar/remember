import { useLocalSearchParams } from 'expo-router'
import { EditMemoryScreen } from '@/features/memories/EditMemoryScreen'

export default function EditMemory() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EditMemoryScreen id={id} />
}
