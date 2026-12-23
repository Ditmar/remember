import { type Href, useRouter } from 'expo-router'
import { type Destination, NavigationBar } from '@/design-system'

const routes: Record<Destination, Href> = { home: '/', memories: '/memories', search: '/search' }

export function MainNavigation({ current }: { current: Destination }) {
  const router = useRouter()
  return (
    <NavigationBar
      current={current}
      onSelect={(destination) => router.navigate(routes[destination])}
      onSave={() => router.push('/memory/new')}
    />
  )
}
