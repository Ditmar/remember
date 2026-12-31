import { useIsFocused, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import {
  ActionTile,
  ActionTiles,
  AppHeader,
  EmptyState,
  ErrorState,
  Icon,
  makeStyles,
  RowGroup,
  SettingRow,
  Skeleton,
  Text,
} from '@/design-system'
import { explain } from '@/domain/errors'
import { dueGroup } from '@/domain/lists'
import { AppScreen } from '@/ui/AppScreen'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useMemoryList } from '../memories/queries'
import { SavedCard } from '../memories/SavedCard'
import { TaskCard } from '../memories/TaskCard'
import { InvitationNotice, SpaceBar } from '../spaces/SpaceBar'
import { useCurrentSpace } from '../spaces/queries'
import { CompanyLinks } from '../company/CompanyLinks'
import { HouseLinks } from './HouseLinks'
import { Shortcuts } from './Shortcuts'

/** How many of each are shown before sending people to the full list. */
const SHOWN = 4

export function HomeScreen() {
  const styles = useStyles()
  const router = useRouter()
  const now = useNow()
  const { drafts } = useServices()
  const { home: t, memories, chat, errors } = useTexts()
  const talks = useFlag('agent')
  const { space } = useCurrentSpace()
  const recent = useMemoryList('all')
  const pending = useMemoryList('pending')
  const write = () => router.push('/memory/new')
  const seeAll = (show: 'pending' | 'all') => router.navigate({ pathname: '/memories', params: { show } })
  // Coming back to this screen draws it again, with the latest draft.
  const draft = useIsFocused() ? drafts.get('new')?.text.trim() : undefined
  const today = pending.items.filter((memory) => dueGroup(memory, now) === 'today')
  const overdue = pending.items.filter((memory) => dueGroup(memory, now) === 'overdue')
  const due = [...today, ...overdue]

  const failed = recent.isError && !recent.data ? recent : pending.isError && !pending.data ? pending : null
  const retry = () => {
    void recent.refetch()
    void pending.refetch()
  }

  let content: ReactNode
  if (failed) {
    content = (
      <ErrorState
        title={t.notLoaded}
        message={`${explain(failed.error, errors)} ${t.safe}`}
        onRetry={retry}
        retrying={recent.isFetching || pending.isFetching}
      />
    )
  } else if (recent.isPending || pending.isPending) {
    content = <Skeleton />
  } else if (recent.items.length === 0) {
    content = (
      <EmptyState title={t.empty.title} message={t.empty.message} action={{ label: t.empty.action, onPress: write }} />
    )
  } else {
    content = (
      <>
        <Group
          title={t.pending}
          count={pending.total > 0 && { shown: pending.total, label: memories.toDo(pending.total) }}
          more={pending.total > 0 && t.allPending}
          onMore={() => seeAll('pending')}
        >
          {due.length > 0 ? (
            <RowGroup>
              {due.slice(0, SHOWN).map((memory) => (
                <TaskCard key={memory.id} memory={memory} now={now} />
              ))}
            </RowGroup>
          ) : (
            <Text variant="small" color="muted">
              {t.clear}
            </Text>
          )}
        </Group>
        <Group title={t.recent} more={recent.total > SHOWN && t.allRecent} onMore={() => seeAll('all')}>
          {recent.items.slice(0, SHOWN).map((memory) => (
            <SavedCard key={memory.id} memory={memory} now={now} compact />
          ))}
        </Group>
      </>
    )
  }

  return (
    <AppScreen tab="home" header={<AppHeader variant="home" onOpenSettings={() => router.navigate('/settings')} />}>
      <View>
        <Text variant="title" heading={2}>
          {t.hello}
        </Text>
        <Text color="muted">{t.question}</Text>
      </View>
      <InvitationNotice />
      <SpaceBar />
      <ActionTiles>
        <ActionTile main icon="microphoneFilled" title={t.save} helper={t.saveHint} onPress={write} />
        <ActionTile icon="searchBold" title={t.ask} helper={t.askHint} onPress={() => router.navigate('/search')} />
      </ActionTiles>
      {draft && <SettingRow icon="edit" title={t.draft} helper={draft} onPress={write} />}
      {talks && <SettingRow icon="chat" title={chat.home} helper={chat.homeHint} onPress={() => router.push('/chat')} />}
      <Shortcuts />
      {/* What was just chosen above. In the personal space, what the person saved goes first. */}
      {space?.kind === 'organization' && <CompanyLinks space={space} />}
      {space?.kind === 'household' && <HouseLinks space={space} />}
      <View style={styles.content}>{content}</View>
      {!space && <HouseLinks space={undefined} />}
    </AppScreen>
  )
}

interface GroupProps {
  title: string
  /** Beside the title. `label` is what screen readers say. */
  count?: { shown: number; label: string } | false
  /** What the link to the full list says to screen readers. */
  more: string | false
  onMore: () => void
  children: ReactNode
}

function Group({ title, count, more, onMore, children }: GroupProps) {
  const styles = useStyles()
  const { home: t } = useTexts()
  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <Text variant="section" heading={2}>
          {title}
        </Text>
        {count && (
          <View accessible aria-label={count.label} style={styles.count}>
            <Text variant="auxiliaryStrong" color="primaryOnTint">
              {count.shown}
            </Text>
          </View>
        )}
        {more && (
          <Pressable
            role="button"
            aria-label={more}
            onPress={onMore}
            hitSlop={{ top: 10, bottom: 10, left: 12 }}
            style={({ pressed }) => [styles.more, pressed && styles.pressed]}
          >
            <Text variant="auxiliaryStrong" color="primaryOnTint">
              {t.seeAll}
            </Text>
            <Icon name="chevronBold" size={14} color="primaryOnTint" />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  content: { gap: spacing[20] },
  group: { gap: spacing[8] },
  heading: { minHeight: 28, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[8] },
  count: {
    minWidth: 22,
    minHeight: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radii.full,
    backgroundColor: colors.tint,
  },
  more: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], minHeight: 28, marginLeft: 'auto' },
  pressed: { opacity: 0.6 },
}))
