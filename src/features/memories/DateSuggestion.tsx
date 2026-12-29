import { useState } from 'react'
import { Keyboard } from 'react-native'
import { DatePicker, SuggestionChip } from '@/design-system'
import { endOfDay, withDay } from '@/domain/dates'
import type { Due } from '@/domain/memory'
import { findMentionedDate } from '@/domain/mentionedDate'
import { useTexts } from '@/ui/ServicesProvider'
import { useDebounced } from '@/ui/useDebounced'

interface DateSuggestionProps {
  text: string
  /** It hides once the memory has a date. */
  dueAt: string | null
  /** The language the memory is written in. */
  language: string
  /** When the words were written, which says what "tomorrow" was. */
  writtenAt: Date
  now: Date
  /** Whether a day can be left without a time. If not, it gets one that has not passed. */
  dayOnly: boolean
  onChoose: (due: Due) => void
  disabled: boolean
}

/**
 * Offers the date the person wrote, such as "mañana a las 3". Pressing it opens
 * the calendar on that day, to confirm it or choose another. It is never
 * applied by itself: "en la mañana" may not mean tomorrow.
 */
export function DateSuggestion({ text, dueAt, language, writtenAt, now, dayOnly, onChoose, disabled }: DateSuggestionProps) {
  const { form, dates } = useTexts()
  const t = form.suggestion
  // While the person writes, it would change at each letter.
  const settled = useDebounced(text, 400)
  const [dismissed, setDismissed] = useState<readonly string[]>([])
  const [choosing, setChoosing] = useState(false)
  const found = findMentionedDate(settled, language, writtenAt, now)
  // A different date can be offered after one is dismissed, or chosen and then removed.
  const key = found && `${found.words.toLowerCase()} ${found.date.toISOString()}`
  if (dueAt || !found || !key || dismissed.includes(key)) return null

  const when = dates.formatDue(found.date, now, found.hasTime)
  return (
    <>
      <SuggestionChip
        icon="calendar"
        label={t.label(when)}
        accessibilityLabel={t.accessibilityLabel(found.words, when)}
        onPress={() => {
          Keyboard.dismiss()
          setChoosing(true)
        }}
        dismissLabel={t.dismiss}
        onDismiss={() => setDismissed([...dismissed, key])}
        disabled={disabled}
      />
      <DatePicker
        visible={choosing}
        value={found.date}
        min={now}
        onConfirm={(day) => {
          setChoosing(false)
          setDismissed([...dismissed, key])
          // The time that was written stays, on the day that was chosen. None is made up.
          const hasTime = found.hasTime || !dayOnly
          const date = hasTime ? withDay(found.date, day, now) : endOfDay(day)
          onChoose({ dueAt: date.toISOString(), hasTime })
        }}
        onCancel={() => setChoosing(false)}
      />
    </>
  )
}
