import { useLocalSearchParams, useRouter } from 'expo-router'
import { MemoriesScreen } from '@/features/memories/MemoriesScreen'

export default function Memories() {
  const router = useRouter()
  const { show, view } = useLocalSearchParams<{ show?: string; view?: string }>()
  return (
    <MemoriesScreen
      filter={show === 'pending' ? 'pending' : 'all'}
      onFilter={(filter) => router.setParams({ show: filter })}
      view={view === 'calendar' ? 'calendar' : 'list'}
      onView={(next) => router.setParams({ view: next })}
    />
  )
}
