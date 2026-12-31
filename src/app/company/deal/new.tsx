import { useLocalSearchParams } from 'expo-router'
import { DealEditScreen } from '@/features/company/DealEditScreen'

export default function NewDeal() {
  const { customer, message } = useLocalSearchParams<{ customer?: string; message?: string }>()
  return <DealEditScreen customer={customer} message={message} />
}
