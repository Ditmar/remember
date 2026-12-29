import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { EmptyState, ErrorState, makeStyles, MemoryCard, Notice, Text } from '@/design-system'
import { addDays } from '@/domain/dates'
import { explain } from '@/domain/errors'
import { dateOf, type Memory } from '@/domain/memory'
import type { AskedDay } from '@/domain/mentionedDate'
import { useTexts } from '@/ui/ServicesProvider'
import { TaskCard } from '../memories/TaskCard'
import { useDays } from '../memories/queries'
import { useCompletion } from '../memories/useCompletion'

interface DayMemoriesProps {
  asked: AskedDay
  now: Date
  /** The day is the whole question, so nothing else is searched. */
  alone: boolean
}

/**
 * When the question asks about a day ("¿qué tengo que hacer el lunes 28?") or
 * some, the memories of those days, by their date and not by their words:
 * "mañana tengo dentista", saved the day before, is there.
 */
export function DayMemories({ asked, now, alone }: DayMemoriesProps) {
  const styles = useStyles()
  const { search, dates, errors } = useTexts()
  const t = search.day
  const day = useDays(asked)
  const { setCompleted, changing } = useCompletion()
  if (day.isPending) return alone ? <Notice tone="loading" title={search.searching} message={search.oneMoment} /> : null

  const last = addDays(asked.to, -1)
  const isOne = last <= asked.from
  if (day.isError && alone) {
    return (
      <ErrorState
        title={isOne ? t.failed : t.failedDays}
        message={`${explain(day.error, errors)} ${search.questionKept}`}
        onRetry={() => void day.refetch()}
        retrying={day.isFetching}
      />
    )
  }
  return (
    <View style={styles.group}>
      <Text variant="section" heading={2}>
        {isOne ? dates.formatDueDay(asked.from, now) : dates.formatDays(asked.from, last, now)}
      </Text>
      {day.isError ? (
        <Notice tone="warning" title={isOne ? t.failed : t.failedDays} message={t.searchStill} />
      ) : day.data.length > 0 ? (
        <>
          <Text variant="label" color="muted" role="status" aria-live="polite">
            {day.data.every(({ task }) => task) ? t.toDo(day.data.length) : t.count(day.data.length)}
          </Text>
          {day.data.map((memory) =>
            memory.task ? (
              <TaskCard
                key={memory.id}
                memory={memory}
                now={now}
                showMentioned
                changingTo={changing[memory.id]}
                onCompletedChange={(completed) => void setCompleted(memory, completed)}
              />
            ) : (
              <MentionCard key={memory.id} memory={memory} now={now} />
            ),
          )}
        </>
      ) : alone ? (
        <EmptyState icon="calendar" title={isOne ? t.nothing : t.nothingDays} message={t.nothingHint} />
      ) : (
        <Text variant="small" color="muted">
          {isOne ? t.nothing : t.nothingDays}
        </Text>
      )}
    </View>
  )
}

/** It is not something to do, so there is nothing to check off. When it was saved explains its "tomorrow". */
function MentionCard({ memory, now }: { memory: Memory; now: Date }) {
  const router = useRouter()
  const { dates, locale } = useTexts()
  const { id, text, photos, createdAt } = memory
  const date = dateOf(memory)
  const when = date && dates.formatDue(new Date(date.at), now, date.hasTime)
  return (
    <MemoryCard
      text={text}
      savedAt={[when, locale.words.result.savedOn(dates.formatDay(new Date(createdAt), now))].filter(Boolean).join(' · ')}
      {...(photos[0] && { photo: { uri: photos[0].url } })}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id } })}
    />
  )
}

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12] } }))
