import { useLocalSearchParams } from 'expo-router'
import { DealEditScreen } from '@/features/company/DealEditScreen'

export default function EditDeal() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <DealEditScreen id={id} />
}
