import { useLocalSearchParams } from 'expo-router'
import { SimulatorScreen } from '@/features/company/SimulatorScreen'

export default function SimulatorPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <SimulatorScreen id={id} />
}
