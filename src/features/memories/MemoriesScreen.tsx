import { useRouter } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, SectionList, View } from 'react-native'
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  makeStyles,
  SegmentedControl,
  Skeleton,
  Text,
  useTheme,
} from '@/design-system'
import type { MemoryFilter } from '@/api/memories'
import { explain } from '@/domain/errors'
import type { Memory } from '@/domain/memory'
import { type Group, groupByDay, groupByDue } from '@/domain/lists'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useMemoryList } from './queries'
import { SavedCard } from './SavedCard'
import { TaskCard } from './TaskCard'
import { useCompletion } from './useCompletion'

export function MemoriesScreen({ filter, onFilter }: { filter: MemoryFilter; onFilter: (filter: MemoryFilter) => void }) {
  const styles = useStyles()
  const { memories: t } = useTexts()
  const views: { value: MemoryFilter; label: string }[] = [
    { value: 'all', label: t.recent },
    { value: 'pending', label: t.pending },
  ]
  return (
    <AppScreen
      tab="memories"
      scroll={false}
      header={
        <View style={styles.header}>
          <AppHeader variant="title" title={t.title} />
          <SegmentedControl label={t.show} options={views} value={filter} onChange={onFilter} />
        </View>
      }
    >
      {/* Each view keeps its own place in the list. */}
      <MemoryList key={filter} filter={filter} onFilter={onFilter} />
    </AppScreen>
  )
}

function MemoryList({ filter, onFilter }: { filter: MemoryFilter; onFilter: (filter: MemoryFilter) => void }) {
  const styles = useStyles()
  const { colors } = useTheme()
  const now = useNow()
  const { memories: t, errors, dates } = useTexts()
  const list = useMemoryList(filter)
  const { setCompleted, changing } = useCompletion()
  const [refreshing, setRefreshing] = useState(false)
  const pending = filter === 'pending'
  const groups = pending ? groupByDue(list.items, now, t.groups) : groupByDay(list.items, now, dates.formatDayTitle)

  function loadMore() {
    if (list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError) void list.fetchNextPage()
  }

  async function refresh() {
    setRefreshing(true)
    await list.refetch()
    setRefreshing(false)
  }

  return (
    <SectionList<Memory, Group>
      sections={groups}
      keyExtractor={(memory) => memory.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.primary}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
        />
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.6}
      ListHeaderComponent={
        <Text variant="label" color="muted" aria-live="polite" style={styles.total}>
          {list.isSuccess ? (pending ? t.toDo : t.saved)(list.total) : ' '}
        </Text>
      }
      renderSectionHeader={({ section }) => (
        <Text variant="label" color="muted" heading={2} style={styles.group}>
          {section.title}
        </Text>
      )}
      renderItem={({ item }) => (
        <View style={styles.item}>
          {pending ? (
            <TaskCard
              memory={item}
              now={now}
              changingTo={changing[item.id]}
              onCompletedChange={(completed) => void setCompleted(item, completed)}
            />
          ) : (
            <SavedCard memory={item} now={now} />
          )}
        </View>
      )}
      ListEmptyComponent={<Nothing list={list} pending={pending} onSeeAll={() => onFilter('all')} />}
      ListFooterComponent={
        list.isFetchingNextPage ? (
          <Skeleton count={1} label={t.loadingMore} />
        ) : list.isFetchNextPageError ? (
          <View style={styles.more}>
            <Text variant="small" color="muted" role="alert">
              {t.notMore} {explain(list.error, errors)}
            </Text>
            <Button variant="secondary" label={t.tryAgain} onPress={() => void list.fetchNextPage()} />
          </View>
        ) : undefined
      }
    />
  )
}

interface NothingProps {
  list: ReturnType<typeof useMemoryList>
  pending: boolean
  onSeeAll: () => void
}

/** Instead of the list: while it loads, if it fails or if there is nothing in it. */
function Nothing({ list, pending, onSeeAll }: NothingProps) {
  const styles = useStyles()
  const router = useRouter()
  const { memories: t, home, errors } = useTexts()
  const write = () => router.push('/memory/new')
  if (list.isPending) return <Skeleton />
  if (list.isError) {
    return (
      <ErrorState
        title={home.notLoaded}
        message={`${explain(list.error, errors)} ${home.safe}`}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    )
  }
  if (!pending) {
    return (
      <EmptyState
        title={t.empty.title}
        message={t.empty.message}
        action={{ label: t.save, onPress: write }}
      />
    )
  }
  return (
    <View style={styles.more}>
      <EmptyState
        icon="check"
        title={t.done.title}
        message={t.done.message}
        action={{ label: t.save, onPress: write }}
      />
      <Button variant="text" label={t.seeAll} onPress={onSeeAll} />
    </View>
  )
}

const useStyles = makeStyles(({ spacing, sizes }) => ({
  content: { paddingHorizontal: sizes.gutter, paddingBottom: spacing[24] },
  header: { gap: spacing[8] },
  total: { paddingVertical: spacing[12] },
  group: { paddingTop: spacing[8], paddingBottom: spacing[12] },
  item: { paddingBottom: spacing[12] },
  more: { gap: spacing[12] },
}))
