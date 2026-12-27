import { useState } from 'react'
import { Keyboard } from 'react-native'
import { Button, DatePicker, Notice, SettingRow, TimePicker } from '@/design-system'
import { ReminderHint } from '../reminders/ReminderHint'
import { atTime, withDay } from '@/domain/dates'
import { useTexts } from '@/ui/ServicesProvider'

interface DueFieldsProps {
  dueAt: string | null
  onChange: (dueAt: string | null) => void
  now: Date
  error?: string | undefined
  disabled: boolean
}

/** The date of a to-do, which is optional. The time appears once there is a date. */
export function DueFields({ dueAt, onChange, now, error, disabled }: DueFieldsProps) {
  const { form: t, dates } = useTexts()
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
        title={due ? dates.formatLongDay(due) : t.addDate}
        helper={due ? t.changeDate : t.optional}
        onPress={() => open('date')}
        disabled={disabled}
      />
      {due && (
        <SettingRow
          icon="clock"
          title={dates.formatTime(due)}
          helper={t.changeTime}
          onPress={() => open('time')}
          disabled={disabled}
        />
      )}
      {due && due > now && <ReminderHint />}
      {error !== undefined && <Notice tone="error" title={t.checkDate} message={error} />}
      {due && <Button variant="text" label={t.removeDate} onPress={() => onChange(null)} disabled={disabled} />}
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
