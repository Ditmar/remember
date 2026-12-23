import { useState } from 'react'
import { Keyboard } from 'react-native'
import { Button, DatePicker, Notice, SettingRow, TimePicker } from '@/design-system'
import { ReminderHint } from '../reminders/ReminderHint'
import { atTime, formatLongDay, formatTime, withDay } from '@/domain/dates'

interface DueFieldsProps {
  dueAt: string | null
  onChange: (dueAt: string | null) => void
  now: Date
  error?: string | undefined
  disabled: boolean
}

/** The date of a to-do, which is optional. The time appears once there is a date. */
export function DueFields({ dueAt, onChange, now, error, disabled }: DueFieldsProps) {
  const [choosing, setChoosing] = useState<'date' | 'time' | null>(null)
  const due = dueAt ? new Date(dueAt) : null
  const open = (picker: 'date' | 'time') => {
    // Otherwise it comes back on closing, and takes people away from what they have just chosen.
    Keyboard.dismiss()
    setChoosing(picker)
  }
  const choose = (date: Date) => {
    onChange(date.toISOString())
    setChoosing(null)
  }
  return (
    <>
      <SettingRow
        icon="calendar"
        title={due ? formatLongDay(due) : 'Add a date'}
        helper={due ? 'Date. Tap to change it.' : 'Optional'}
        onPress={() => open('date')}
        disabled={disabled}
      />
      {due && (
        <SettingRow
          icon="clock"
          title={formatTime(due)}
          helper="Time. Tap to change it."
          onPress={() => open('time')}
          disabled={disabled}
        />
      )}
      {due && due > now && <ReminderHint />}
      {error !== undefined && <Notice tone="error" title="Check the date" message={error} />}
      {due && <Button variant="text" label="Remove the date" onPress={() => onChange(null)} disabled={disabled} />}
      <DatePicker
        visible={choosing === 'date'}
        value={due}
        min={now}
        onConfirm={(day) => choose(withDay(due, day, now))}
        onCancel={() => setChoosing(null)}
      />
      {due && (
        <TimePicker
          visible={choosing === 'time'}
          hours={due.getHours()}
          minutes={due.getMinutes()}
          onConfirm={(hours, minutes) => choose(atTime(due, hours, minutes))}
          onCancel={() => setChoosing(null)}
        />
      )}
    </>
  )
}
