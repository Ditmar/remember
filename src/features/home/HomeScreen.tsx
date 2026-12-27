import { useIsFocused, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { AppHeader, Button, EmptyState, ErrorState, makeStyles, Skeleton, Text } from '@/design-system'
import { explain } from '@/domain/errors'
import { dueGroup } from '@/domain/lists'
import { AppScreen } from '@/ui/AppScreen'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useMemoryList } from '../memories/queries'
import { SavedCard } from '../memories/SavedCard'
import { TaskCard } from '../memories/TaskCard'
import { useCompletion } from '../memories/useCompletion'
import { WriteBox } from './WriteBox'

/** How many of each are shown before sending people to the full list. */
const SHOWN = 4

export function HomeScreen() {
  const router = useRouter()
  const now = useNow()
  const { drafts } = useServices()
  const { home: t, errors } = useTexts()
  const recent = useMemoryList('all')
  const pending = useMemoryList('pending')
  const { setCompleted, changing } = useCompletion()
  const write = () => router.push('/memory/new')
  // Coming back to this screen draws it again, with the latest draft.
  const draft = useIsFocused() ? drafts.get('new')?.text.trim() : undefined
  const due = pending.items.filter((memory) => ['overdue', 'today'].includes(dueGroup(memory, now)))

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
      <EmptyState
        title={t.empty.title}
        message={t.empty.message}
        action={{ label: t.empty.action, onPress: write }}
      />
    )
  } else {
    content = (
      <>
        {due.length > 0 && (
          <Group
            title={t.due}
            more={due.length > SHOWN && t.allDue}
            onMore={() => router.navigate({ pathname: '/memories', params: { show: 'pending' } })}
          >
            {due.slice(0, SHOWN).map((memory) => (
              <TaskCard
                key={memory.id}
                memory={memory}
                now={now}
                changingTo={changing[memory.id]}
                onCompletedChange={(completed) => void setCompleted(memory, completed)}
              />
            ))}
          </Group>
        )}
        <Group
          title={t.recent}
          more={recent.total > SHOWN && t.allRecent}
          onMore={() => router.navigate({ pathname: '/memories', params: { show: 'all' } })}
        >
          {recent.items.slice(0, SHOWN).map((memory) => (
            <SavedCard key={memory.id} memory={memory} now={now} />
          ))}
        </Group>
      </>
    )
  }

  return (
    <AppScreen tab="home" header={<AppHeader variant="home" onOpenSettings={() => router.push('/settings')} />}>
      <WriteBox draft={draft} onPress={write} />
      {content}
    </AppScreen>
  )
}

interface GroupProps {
  title: string
  more: string | false
  onMore: () => void
  children: ReactNode
}

function Group({ title, more, onMore, children }: GroupProps) {
  const styles = useStyles()
  return (
    <View style={styles.group}>
      <Text variant="section" heading={2}>
        {title}
      </Text>
      {children}
      {more && <Button variant="text" label={more} onPress={onMore} />}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12], paddingTop: spacing[8] } }))
