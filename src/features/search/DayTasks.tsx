import { View } from 'react-native'
import { makeStyles, Notice, Text } from '@/design-system'
import { findAskedDay } from '@/domain/mentionedDate'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { TaskCard } from '../memories/TaskCard'
import { useDays } from '../memories/queries'
import { useCompletion } from '../memories/useCompletion'

/**
 * When the question asks about a day ("¿qué tengo que hacer el lunes 28?"), the
 * to-dos of that day, by their date and not by their words: "mañana tengo
 * dentista", saved the day before, is there.
 */
export function DayTasks({ question, now }: { question: string; now: Date }) {
  const styles = useStyles()
  const { language } = useServices()
  const { search, dates } = useTexts()
  const t = search.day
  const asked = findAskedDay(question, language.code(), now)
  const day = useDays(asked && { from: asked.from, to: asked.to })
  const { setCompleted, changing } = useCompletion()
  if (!asked || day.isPending) return null

  return (
    <View style={styles.group}>
      <Text variant="section" heading={2}>
        {dates.formatDueDay(asked.from, now)}
      </Text>
      {day.isError ? (
        <Notice tone="warning" title={t.failed} message={t.searchStill} />
      ) : day.data.length === 0 ? (
        <Text variant="small" color="muted">
          {t.nothing}
        </Text>
      ) : (
        <>
          <Text variant="label" color="muted" role="status" aria-live="polite">
            {t.count(day.data.length)}
          </Text>
          {day.data.map((memory) => (
            <TaskCard
              key={memory.id}
              memory={memory}
              now={now}
              changingTo={changing[memory.id]}
              onCompletedChange={(completed) => void setCompleted(memory, completed)}
            />
          ))}
        </>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ group: { gap: spacing[12] } }))
