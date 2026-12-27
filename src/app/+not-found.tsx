import { useRouter } from 'expo-router'
import { AppHeader, EmptyState } from '@/design-system'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'

export default function NotFound() {
  const router = useRouter()
  const { notFound: t } = useTexts()
  return (
    <AppScreen header={<AppHeader variant="title" title="Recuerda" />}>
      <EmptyState
        icon="search"
        title={t.title}
        message={t.message}
        action={{ label: t.action, onPress: () => router.replace('/') }}
      />
    </AppScreen>
  )
}
