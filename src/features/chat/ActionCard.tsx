import { useRef } from 'react'
import { View } from 'react-native'
import { Button, makeStyles, Notice, SettingRow, SuggestionCard, Text } from '@/design-system'
import type { ChatAction, ChatButton, Proposed, SavedMemory } from '@/domain/chat'
import { useTexts } from '@/ui/ServicesProvider'
import { useRepeatText } from '@/ui/useRepeatText'
import { ReminderHint } from '../reminders/ReminderHint'
import { useRemindersStatus } from '../reminders/useRemindersStatus'
import { useAction } from '../spaces/useAction'
import { usePress } from './queries'

interface ActionCardProps {
  action: ChatAction
  space: string | null
  now: Date
  onOpen: (memoryId: string) => void
}

/** What the assistant did, or asks to do. While it waits, nothing has changed: only these buttons say yes. */
export function ActionCard({ action: { id, status, proposal, memory, buttons, expiresAt }, space, now, onOpen }: ActionCardProps) {
  const { chat: t } = useTexts()
  const send = usePress(space, id)
  const { run, working, problem } = useAction()
  /** Known at once, unlike the state: a second press can come before the button is drawn again. */
  const busy = useRef(false)

  if (status === 'done') return memory && <Saved memory={memory} now={now} onOpen={onOpen} />
  const isLate = Date.parse(expiresAt) <= now.getTime()
  if (status !== 'proposed' || !proposal || isLate) {
    return (
      <Text variant="small" color="muted">
        {t.ended[status === 'proposed' ? 'expired' : status]}
      </Text>
    )
  }

  async function press({ id }: ChatButton) {
    if (busy.current) return
    busy.current = true
    await run(() => send(id), { conflict: t.changed, not_found: t.changed })
    busy.current = false
  }

  const { before, after, why } = proposal
  return (
    <SuggestionCard icon="note" title={before ? t.change : t.save} message={why.includes('shared') ? t.shared : t.waits}>
      {before && <Content title={t.before} content={before} now={now} />}
      <Content title={before ? t.after : null} content={after} now={now} />
      {problem && <Notice tone="error" title={t.notDone} message={problem} />}
      {buttons.map((button) => (
        <Button
          key={button.id}
          variant={button.choice === 'accept' ? 'primary' : 'text'}
          label={button.choice === 'accept' ? t.accept : t.reject}
          onPress={() => void press(button)}
          {...(button.choice === 'accept' ? { loading: working } : { disabled: working })}
        />
      ))}
    </SuggestionCard>
  )
}

/** What was saved, as it is now and, if the phone will not warn about it, why. */
function Saved({ memory: { id, text, due }, now, onOpen }: { memory: SavedMemory; now: Date; onOpen: (memoryId: string) => void }) {
  const { chat: t, dates } = useTexts()
  const repeatText = useRepeatText()
  const status = useRemindersStatus()
  const at = due && new Date(due.at)
  return (
    <>
      <SettingRow icon="check" title={text} helper={[t.done, at && dates.formatDue(at, now, due.hasTime), due?.repeat && repeatText(due.repeat, now)].filter(Boolean).join(' · ')} onPress={() => onOpen(id)} />
      {at && at > now && status !== 'on' && <ReminderHint due={{ dueAt: due.at, hasTime: due.hasTime }} now={now} />}
    </>
  )
}

/** All that would be saved, so that nothing is accepted without having been seen. */
function Content({ title, content: { text, person, place, item, task, checklist }, now }: { title: string | null; content: Proposed; now: Date }) {
  const styles = useStyles()
  const { chat: t, repeat, system, dates } = useTexts()
  const repeatText = useRepeatText()
  const { detail } = system
  const details = [
    [t.when, task && (task.dueAt ? dates.formatDue(new Date(task.dueAt), now, task.hasTime) : t.noDate)],
    [repeat.label, task?.repeat && repeatText(task.repeat, now)],
    [detail.person, person],
    [detail.place, place],
    [detail.item, item],
  ].filter(([, value]) => value)
  return (
    <View style={styles.content}>
      {title && (
        <Text variant="label" color="muted">
          {title}
        </Text>
      )}
      <Text>{text}</Text>
      {details.map(([name, value]) => (
        <Text key={name} variant="small" color="muted">{`${name}: ${value}`}</Text>
      ))}
      {checklist.map((each, index) => (
        <Text key={index} variant="small">{`• ${each}`}</Text>
      ))}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ content: { gap: spacing[4] } }))
