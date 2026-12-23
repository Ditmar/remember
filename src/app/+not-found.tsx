import { useRouter } from 'expo-router'
import { AppHeader, EmptyState } from '@/design-system'
import { AppScreen } from '@/ui/AppScreen'

export default function NotFound() {
  const router = useRouter()
  return (
    <AppScreen header={<AppHeader variant="title" title="Recuerda" />}>
      <EmptyState
        icon="search"
        title="There is nothing here"
        message="The address may have changed."
        action={{ label: 'Go to the start', onPress: () => router.replace('/') }}
      />
    </AppScreen>
  )
}
