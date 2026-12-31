import { useState } from 'react'
import { Keyboard } from 'react-native'
import { Button, DatePicker, Notice, SettingRow, TimePicker } from '@/design-system'
import { ReminderHint } from '../reminders/ReminderHint'
import { atTime, endOfDay, withDay } from '@/domain/dates'
import { moveDue } from '@/domain/draft'
import type { Due } from '@/domain/memory'
import { useTexts } from '@/ui/ServicesProvider'

interface DueFieldsProps {
  due: Due
  onChange: (due: Due) => void
  /** Whether it can be left without a time. */
  dayOnly: boolean
  now: Date
  /** The phone only reminds of what is in the personal space. */
  withReminder?: boolean
  error?: string | undefined
  disabled: boolean
}

/** The date of a to-do, which is optional. The time appears once there is a date. */
export function DueFields({ due: { dueAt, hasTime }, onChange, dayOnly, now, withReminder = true, error, disabled }: DueFieldsProps) {
  const { form: t, dates } = useTexts()
  const [choosing, setChoosing] = useState<'date' | 'time' | null>(null)
  const due = dueAt ? new Date(dueAt) : null
  const open = (picker: 'date' | 'time') => {
    // Otherwise it comes back on closing, and takes people away from what they have just chosen.
    Keyboard.dismiss()
    setChoosing(picker)
  }
  const choose = (chosen: Due) => {
    onChange(chosen)
    setChoosing(null)
  }
  const at = (date: Date): Due => ({ dueAt: date.toISOString(), hasTime: true })
  return (
    <>
      <SettingRow
        icon="calendar"
        title={due ? dates.formatLongDay(due) : t.addDate}
        helper={due ? t.changeDate : t.optional}
        onPress={() => open('date')}
        disabled={disabled}
      />
      {due && dayOnly && (
        <SettingRow
          title={t.withTime}
          helper={t.withTimeHelper}
          value={hasTime}
          onValueChange={(on) =>
            onChange(on ? at(withDay(null, due, now)) : { dueAt: endOfDay(due).toISOString(), hasTime: false })
          }
          disabled={disabled}
        />
      )}
      {due && hasTime && (
        <SettingRow
          icon="clock"
          title={dates.formatTime(due)}
          helper={t.changeTime}
          onPress={() => open('time')}
          disabled={disabled}
        />
      )}
      {withReminder && due && due > now && <ReminderHint due={{ dueAt, hasTime }} now={now} />}
      {error !== undefined && <Notice tone="error" title={t.checkDate} message={error} />}
      {due && (
        <Button
          variant="text"
          label={t.removeDate}
          onPress={() => onChange({ dueAt: null, hasTime: true })}
          disabled={disabled}
        />
      )}
      <DatePicker
        visible={choosing === 'date'}
        value={due}
        min={now}
        onConfirm={(day) => choose(moveDue({ dueAt, hasTime }, day, now))}
        onCancel={() => setChoosing(null)}
      />
      {due && (
        <TimePicker
          visible={choosing === 'time'}
          hours={due.getHours()}
          minutes={due.getMinutes()}
          onConfirm={(hours, minutes) => choose(at(atTime(due, hours, minutes)))}
          onCancel={() => setChoosing(null)}
        />
      )}
    </>
  )
}
