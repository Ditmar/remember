import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { Button, makeStyles, SettingRow, Text } from '@/design-system'
import type { Line } from '@/domain/chat'
import { isSameDay } from '@/domain/dates'
import { useTexts } from '@/ui/ServicesProvider'
import { ActionCard } from './ActionCard'

interface BubbleProps {
  line: Line
  now: Date
  space: string | null
  /** Why it could not be sent. */
  problem: string | null
  onAgain: () => void
  onEdit: (() => void) | null
}

/** What one of them said and, below it, where it comes from and what it did. */
export function Bubble({ line: { message, waiting }, now, space, problem, onAgain, onEdit }: BubbleProps) {
  const styles = useStyles()
  const router = useRouter()
  const { chat: t, dates } = useTexts()
  const { author, text, at, isErased, reply } = message
  const isMine = author === 'person'
  const date = new Date(at)
  const open = (id: string) => router.push({ pathname: '/memory/[id]', params: { id } })
  return (
    <View style={styles.line}>
      <View role="group" aria-label={isMine ? t.you : t.assistant} style={[styles.bubble, isMine ? styles.mine : styles.other]}>
        <Text selectable color={isErased ? 'muted' : isMine ? 'primaryOnTint' : 'text'}>
          {isErased ? t.erased : text}
        </Text>
        <Text variant="auxiliary" color={isMine ? 'primaryOnTint' : 'muted'}>
          {isSameDay(date, now) ? dates.formatTime(date) : dates.formatSaved(date, now)}
        </Text>
      </View>
      {reply && reply.sources.length > 0 && (
        <>
          <Text variant="label" color="muted">
            {t.sources}
          </Text>
          {reply.sources.map(({ memoryId, text }) => (
            <SettingRow key={memoryId} icon="note" title={text} onPress={() => open(memoryId)} />
          ))}
        </>
      )}
      {reply?.actions.map((action) => (
        <ActionCard key={action.id} action={action} space={space} now={now} onOpen={open} />
      ))}
      {waiting === 'thinking' && (
        <Text variant="small" color="muted" role="status" aria-live="polite">
          {t.thinking}
        </Text>
      )}
      {(waiting === 'failed' || waiting === 'forgotten') && (
        <View role="alert" style={styles.failed}>
          <Text variant="small" color="danger">
            {[waiting === 'failed' ? t.notSent : t.notAnswered, problem].filter(Boolean).join(' ')}
          </Text>
          <View style={styles.choices}>
            <Button variant="text" label={t.again} onPress={onAgain} />
            {onEdit && <Button variant="text" label={t.edit} onPress={onEdit} />}
          </View>
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  line: { gap: spacing[8] },
  bubble: { maxWidth: '88%', gap: spacing[4], paddingVertical: spacing[12], paddingHorizontal: spacing[16], borderRadius: radii.card },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.tint, borderBottomRightRadius: radii.badge },
  other: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: radii.badge },
  failed: { alignItems: 'flex-end' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing[8] },
}))
