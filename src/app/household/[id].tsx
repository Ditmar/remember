import { useLocalSearchParams } from 'expo-router'
import { HouseholdScreen } from '@/features/spaces/HouseholdScreen'

export default function Household() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <HouseholdScreen id={id} />
}
