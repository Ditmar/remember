import { useLocalSearchParams } from 'expo-router'
import { CustomerScreen } from '@/features/company/CustomerScreen'

export default function CustomerPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <CustomerScreen id={id} />
}
