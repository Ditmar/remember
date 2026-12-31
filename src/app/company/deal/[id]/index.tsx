import { useLocalSearchParams } from 'expo-router'
import { DealScreen } from '@/features/company/DealScreen'

export default function DealPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <DealScreen id={id} />
}
