import { useLocalSearchParams } from 'expo-router'
import { ThingScreen } from '@/features/house/ThingScreen'

export default function Thing() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ThingScreen id={id} />
}
