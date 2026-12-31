import { useState } from 'react'
import { Keyboard } from 'react-native'
import { Button, ChoiceChips, DatePicker, Notice, SettingRow, TimePicker } from '@/design-system'
import { ReminderHint } from '../reminders/ReminderHint'
import { atTime, endOfDay, withDay } from '@/domain/dates'
import { moveDue } from '@/domain/draft'
import type { Due } from '@/domain/memory'
import { dateOfDay, dayOf, type Rule, startingOn, usualEnd, type Weekday, weekdayOf, weekdays } from '@/domain/repeat'
import { useTexts } from '@/ui/ServicesProvider'

interface DueFieldsProps {
  due: Due
  onChange: (due: Due) => void
  /** Whether it can be left without a time. */
  dayOnly: boolean
  /** Whether it can be done again on some days. */
  canRepeat?: boolean
  now: Date
  /** The phone only reminds of what is in the personal space. */
  withReminder?: boolean
  error?: string | undefined
  disabled: boolean
}

/** The date of a to-do, which is optional. The time appears once there is a date. */
export function DueFields({ due: { dueAt, hasTime, repeat }, onChange, dayOnly, canRepeat = false, now, withReminder = true, error, disabled }: DueFieldsProps) {
  const { form: t, repeat: words, dates } = useTexts()
  const [choosing, setChoosing] = useState<'date' | 'time' | 'until' | null>(null)
  const due = dueAt ? new Date(dueAt) : null
  const open = (picker: 'date' | 'time' | 'until') => {
    // Otherwise it comes back on closing, and takes people away from what they have just chosen.
    Keyboard.dismiss()
    setChoosing(picker)
  }
  /** The first one is always on one of its days, and it is seen here. */
  const change = (chosen: Due, rule: Rule | null | undefined = repeat) =>
    onChange(rule && chosen.dueAt ? startingOn({ dueAt: chosen.dueAt, hasTime: chosen.hasTime }, rule, now) : { ...chosen, repeat: undefined })
  const choose = (chosen: Due) => {
    change(chosen)
    setChoosing(null)
  }
  const toggle = ({ days, until }: Rule, day: Weekday) => {
    const chosen = weekdays.filter((each) => (each === day) !== days.includes(each))
    // Without any, it is not a series: the switch is for that.
    if (chosen.length > 0) change({ dueAt, hasTime }, { days: chosen, until })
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
            change(on ? at(withDay(null, due, now)) : { dueAt: endOfDay(due).toISOString(), hasTime: false })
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
      {due && canRepeat && (
        <SettingRow
          title={words.turnOn}
          helper={words.turnOnHelper}
          value={Boolean(repeat)}
          onValueChange={(on) => change({ dueAt, hasTime }, on ? { days: [weekdayOf(due)], until: usualEnd(due) } : null)}
          disabled={disabled}
        />
      )}
      {due && repeat && (
        <>
          <ChoiceChips
            label={words.days}
            options={weekdays.map((day) => ({ value: day, label: words.weekdays[day] }))}
            values={repeat.days}
            onToggle={(day) => toggle(repeat, day)}
            disabled={disabled}
          />
          <SettingRow
            icon="calendar"
            title={words.until(dates.formatDay(dateOfDay(repeat.until), now))}
            helper={words.changeUntil}
            onPress={() => open('until')}
            disabled={disabled}
          />
        </>
      )}
      {withReminder && due && due > now && <ReminderHint due={{ dueAt, hasTime }} now={now} />}
      {error !== undefined && <Notice tone="error" title={t.checkDate} message={error} />}
      {due && (
        <Button
          variant="text"
          label={t.removeDate}
          onPress={() => onChange({ dueAt: null, hasTime: true, repeat: undefined })}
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
      {due && repeat && (
        <DatePicker
          visible={choosing === 'until'}
          value={dateOfDay(repeat.until)}
          min={due > now ? due : now}
          onConfirm={(day) => {
            change({ dueAt, hasTime }, { days: repeat.days, until: dayOf(day) })
            setChoosing(null)
          }}
          onCancel={() => setChoosing(null)}
        />
      )}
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
