import { useRouter } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { RefreshControl, SectionList, View } from 'react-native'
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  makeStyles,
  MonthCalendar,
  SegmentedControl,
  Skeleton,
  Text,
  useTheme,
} from '@/design-system'
import type { MemoryFilter } from '@/api/memories'
import { isSameMonth } from '@/domain/dates'
import { explain } from '@/domain/errors'
import type { Memory } from '@/domain/memory'
import { dueGroup, type Group, groupByDay, groupByDue, isDueOn, markDays } from '@/domain/lists'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { SpaceBar } from '../spaces/SpaceBar'
import { useMemoryList } from './queries'
import { SavedCard } from './SavedCard'
import { TaskCard } from './TaskCard'
import { useCompletion } from './useCompletion'

/** How to see what is pending. */
export type PendingView = 'list' | 'calendar'

interface MemoriesScreenProps {
  filter: MemoryFilter
  onFilter: (filter: MemoryFilter) => void
  view: PendingView
  onView: (view: PendingView) => void
}

interface Section extends Group {
  /** Beside the title. Only in the calendar. */
  count?: string
}

export function MemoriesScreen({ filter, onFilter, view, onView }: MemoriesScreenProps) {
  const styles = useStyles()
  const { colors } = useTheme()
  const now = useNow()
  const { memories: t, errors, dates } = useTexts()
  const list = useMemoryList(filter)
  const { setCompleted, changing } = useCompletion()
  const [refreshing, setRefreshing] = useState(false)
  // Until another day is chosen it is today, also after midnight.
  const [chosen, setChosen] = useState<Date | null>(null)
  const day = chosen ?? now
  const content = useRef<SectionList<Memory, Section>>(null)
  const pending = filter === 'pending'
  const calendar = pending && view === 'calendar'
  const { items, fetchNextPage } = list
  const canLoadMore = list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError

  // Home can open the other list while this one is scrolled.
  useEffect(() => content.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false }), [filter])

  // A calendar with only some of the days would say that the others are free.
  useEffect(() => {
    if (calendar && canLoadMore) void fetchNextPage()
  }, [calendar, canLoadMore, fetchNextPage])

  const marks = useMemo(() => markDays(items, now), [items, now])

  async function refresh() {
    setRefreshing(true)
    await list.refetch()
    setRefreshing(false)
  }

  /** The day to show in another month: today, or the first one that has something. */
  function showMonth(month: Date) {
    if (isSameMonth(month, now)) return setChosen(null)
    const first = Math.min(...[...marks.keys()].filter((time) => isSameMonth(new Date(time), month)))
    setChosen(Number.isFinite(first) ? new Date(first) : month)
  }

  let sections: Section[]
  if (!pending) sections = groupByDay(items, now, dates.formatDayTitle)
  else if (!calendar) sections = groupByDue(items, now, t.groups)
  else if (items.length === 0) sections = []
  else {
    const thatDay = items.filter((memory) => isDueOn(memory, day))
    const undated = items.filter((memory) => dueGroup(memory, now) === 'undated')
    sections = [
      { key: 'day', title: dates.formatFullDay(day, now), count: t.pendingThatDay(thatDay.length), data: thatDay },
      ...(undated.length > 0 ? [{ key: 'undated', title: t.groups.undated, data: undated }] : []),
    ]
  }

  const inMonth = ({ task }: Memory) => task !== null && task.dueAt !== null && isSameMonth(new Date(task.dueAt), day)

  return (
    <AppScreen tab="memories" scroll={false} header={<AppHeader variant="title" title={t.title} />}>
      <SectionList<Memory, Section>
        ref={content}
        sections={sections}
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
        onEndReached={() => canLoadMore && void fetchNextPage()}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={styles.header}>
            <SpaceBar />
            <Text variant="label" color="muted" aria-live="polite">
              {list.isSuccess ? (pending ? t.toDo : t.saved)(list.total) : ' '}
            </Text>
            <SegmentedControl
              size="large"
              label={t.show}
              options={[
                { value: 'all', label: t.recent },
                { value: 'pending', label: t.pending },
              ]}
              value={filter}
              onChange={onFilter}
            />
            {pending && (
              <View style={styles.view}>
                <Text variant="label" color="muted">
                  {t.view}
                </Text>
                <View style={styles.viewOptions}>
                  <SegmentedControl
                    size="small"
                    label={t.view}
                    options={[
                      { value: 'list', label: t.list },
                      { value: 'calendar', label: t.calendar },
                    ]}
                    value={view}
                    onChange={onView}
                  />
                </View>
              </View>
            )}
            {calendar && items.length > 0 && (
              <MonthCalendar
                selected={day}
                today={now}
                marks={marks}
                summary={t.dated(items.filter(inMonth).length)}
                onSelect={setChosen}
                onMonthChange={showMonth}
              />
            )}
          </View>
        }
        renderSectionHeader={({ section }) =>
          calendar ? (
            <View style={[styles.group, styles.day]}>
              <Text variant="labelStrong" heading={2} style={styles.dayTitle}>
                {section.title}
              </Text>
              {section.count !== undefined && (
                <Text variant="auxiliaryMedium" color="muted" aria-live="polite">
                  {section.count}
                </Text>
              )}
            </View>
          ) : (
            <Text variant="label" color="muted" heading={2} style={styles.group}>
              {section.title}
            </Text>
          )
        }
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <Text variant="small" color="muted" style={styles.item}>
              {t.nothingThatDay}
            </Text>
          ) : null
        }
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
              <Button variant="secondary" label={t.tryAgain} onPress={() => void fetchNextPage()} />
            </View>
          ) : undefined
        }
      />
    </AppScreen>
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
  header: { gap: spacing[12], paddingTop: spacing[4], paddingBottom: spacing[8] },
  view: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[12] },
  viewOptions: { flexShrink: 1, width: 216 },
  group: { paddingTop: spacing[8], paddingBottom: spacing[12] },
  day: { flexDirection: 'row', alignItems: 'center', gap: spacing[12], paddingBottom: spacing[8] },
  dayTitle: { flex: 1 },
  item: { paddingBottom: spacing[12] },
  more: { gap: spacing[12] },
}))
