import { useRouter } from 'expo-router'
import { AppHeader, Button, EmptyState, ErrorState, Notice, Skeleton, Text } from '@/design-system'
import { explain } from '@/domain/errors'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useNow } from '@/ui/useNow'
import { SavedCard } from '../memories/SavedCard'
import { useThings } from '../spaces/queries'
import { DocumentList } from './DocumentList'
import { WarrantyNotice } from './WarrantyNotice'

/** One thing of the house. `id`: the one of any of its memories, because things have none. */
export function ThingScreen({ id }: { id: string }) {
  const router = useRouter()
  const goBack = useGoBack('/things')
  const now = useNow()
  const { house: t, facts, errors, home } = useTexts()
  const { data, error, isFetching, refetch } = useThings()
  const thing = data?.find(({ memories }) => memories.some((memory) => memory.id === id))
  const title = thing?.name ?? t.unnamed
  return (
    <AppScreen
      header={<AppHeader variant="back" title={thing ? title : t.things} onBack={goBack} />}
      footer={
        thing && (
          <Button
            variant="secondary"
            icon="plus"
            label={t.add}
            onPress={() => router.push({ pathname: '/memory/new', params: { ...(thing.name && { item: thing.name }) } })}
          />
        )
      }
    >
      {thing ? (
        <>
          {thing.warranty && <WarrantyNotice warranty={thing.warranty} />}
          {thing.conflicts.length > 0 && (
            <Notice tone="warning" title={t.conflict} message={t.conflictHelp(thing.conflicts.map((kind) => facts.names[kind] ?? kind).join(', '))} />
          )}
          {thing.memories.map((memory) => (
            <DocumentList key={memory.id} memory={memory} canEdit={false} />
          ))}
          <Text variant="section" heading={2}>
            {t.all}
          </Text>
          {thing.memories.map((memory) => (
            <SavedCard key={memory.id} memory={memory} now={now} />
          ))}
        </>
      ) : data ? (
        <EmptyState icon="item" title={t.missing} message={t.empty.message} action={{ label: t.things, onPress: () => router.dismissTo('/things') }} />
      ) : error ? (
        <ErrorState title={t.failed} message={`${explain(error, errors)} ${home.safe}`} onRetry={() => void refetch()} retrying={isFetching} />
      ) : (
        <Skeleton />
      )}
    </AppScreen>
  )
}
