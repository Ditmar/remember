import { useRouter } from 'expo-router'
import type { Thing } from '@/api/spaces'
import { AppHeader, Button, EmptyState, ErrorState, SettingRow, Skeleton } from '@/design-system'
import { explain } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'
import { SpaceBar } from '../spaces/SpaceBar'
import { useThings } from '../spaces/queries'
import { useWarrantyWords } from './WarrantyNotice'

/** What the house has, with its papers. Of the space where the person is. */
export function ThingsScreen() {
  const router = useRouter()
  const goBack = useGoBack()
  const { house: t, errors, home } = useTexts()
  const { data, error, isFetching, refetch } = useThings()
  const add = () => router.push('/memory/new')
  return (
    <AppScreen header={<AppHeader variant="back" title={t.things} onBack={goBack} />}>
      <SpaceBar />
      {data ? (
        data.length > 0 ? (
          <>
            {data.map((thing) => (
              <ThingRow key={thing.memories[0]!.id} thing={thing} />
            ))}
            <Button variant="secondary" icon="plus" label={t.empty.action} onPress={add} />
          </>
        ) : (
          <EmptyState icon="item" title={t.empty.title} message={t.empty.message} action={{ label: t.empty.action, onPress: add }} />
        )
      ) : error ? (
        <ErrorState title={t.failed} message={`${explain(error, errors)} ${home.safe}`} onRetry={() => void refetch()} retrying={isFetching} />
      ) : (
        <Skeleton />
      )}
    </AppScreen>
  )
}

function ThingRow({ thing: { name, memories, warranty, conflicts } }: { thing: Thing }) {
  const router = useRouter()
  const { house: t } = useTexts()
  const covered = useWarrantyWords(warranty ?? { until: null, certain: true, missing: null })
  const papers = memories.flatMap(({ documents, photos }) => [...documents, ...photos]).length
  const about = [conflicts.length > 0 ? t.conflict : warranty && covered.title, papers > 0 && t.documents(papers)].filter(Boolean).join(' · ')
  return (
    <SettingRow
      icon="item"
      title={name ?? memories[0]!.text}
      helper={about || t.memories(memories.length)}
      onPress={() => router.push({ pathname: '/thing/[id]', params: { id: memories[0]!.id } })}
    />
  )
}
