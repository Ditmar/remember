import { useLocalSearchParams } from 'expo-router'
import { CustomerEditScreen } from '@/features/company/CustomerEditScreen'

export default function EditCustomer() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <CustomerEditScreen id={id} />
}
