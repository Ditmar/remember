import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, View, type ViewInstance } from 'react-native'
import { Dialog } from '../../internal/Dialog'
import { Touchable } from '../../internal/Touchable'
import { useLocale } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Button } from '../Button/Button'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'
import { addDays, addMonths, startOfDay, startOfMonth, weeksOf } from './calendar'

export interface DatePickerProps {
  visible: boolean
  title?: string
  value: Date | null
  /** The first day that can be chosen. */
  min: Date
  /** Receives the day, without a time. */
  onConfirm: (day: Date) => void
  onCancel: () => void
}

/** "noviembre de 2026" is a title: "Noviembre de 2026". */
const capitalized = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)
const arrows: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export function DatePicker(props: DatePickerProps) {
  // It starts again from the current value each time it opens.
  return props.visible ? <OpenDatePicker {...props} /> : null
}

function OpenDatePicker({ visible, title, value, min, onConfirm, onCancel }: DatePickerProps) {
  const styles = useStyles()
  const { locale, firstWeekday, words } = useLocale()
  const { monthName, fullDate } = useMemo(() => {
    const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
    const day = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    return { monthName: (date: Date) => capitalized(month.format(date)), fullDate: (date: Date) => capitalized(day.format(date)) }
  }, [locale])
  const weekdays = [...words.date.weekdays.slice(firstWeekday), ...words.date.weekdays.slice(0, firstWeekday)]
  title ??= words.date.title
  const first = startOfDay(min)
  const [selected, setSelected] = useState(() => (value && value >= first ? startOfDay(value) : null))
  const [month, setMonth] = useState(() => startOfMonth(selected ?? first))
  const selectedDay = useRef<ViewInstance>(null)
  const movedWithKeys = useRef(false)

  useEffect(() => {
    if (movedWithKeys.current) selectedDay.current?.focus()
    movedWithKeys.current = false
  }, [selected])

  function show(next: Date) {
    setMonth(next)
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(monthName(next))
  }

  // With a keyboard, the arrows move through the days, as in any calendar.
  const withKeys: object | false = Platform.OS === 'web' && {
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const step = arrows[event.key]
      if (!step || !selected) return
      event.preventDefault()
      const next = addDays(selected, step)
      if (next < first) return
      movedWithKeys.current = true
      setSelected(next)
      setMonth(startOfMonth(next))
    },
  }

  return (
    <Dialog
      visible={visible}
      title={title}
      onRequestClose={onCancel}
      text={
        <Text variant="dialogTitle" heading={2}>
          {title}
        </Text>
      }
    >
      <View style={styles.month}>
        <IconButton
          icon="back"
          label={words.date.previous}
          onPress={() => show(addMonths(month, -1))}
          disabled={month <= startOfMonth(first)}
        />
        <Text variant="bodyStrong" aria-live="polite" style={styles.monthName}>
          {monthName(month)}
        </Text>
        <IconButton icon="chevron" label={words.date.next} onPress={() => show(addMonths(month, 1))} />
      </View>
      <View>
        <View style={styles.week} aria-hidden importantForAccessibility="no-hide-descendants">
          {weekdays.map((name, index) => (
            <View key={index} style={styles.cell}>
              <Text variant="auxiliary" color="muted" maxFontSizeMultiplier={1.4}>
                {name}
              </Text>
            </View>
          ))}
        </View>
        <View role="radiogroup" aria-label={monthName(month)} {...withKeys}>
          {weeksOf(month, firstWeekday).map((week, index) => (
            <View key={index} style={styles.week}>
              {week.map((day, column) => {
                if (!day) return <View key={column} style={styles.cell} />
                const chosen = day.getTime() === selected?.getTime()
                const past = day < first
                return (
                  <Touchable
                    key={column}
                    ref={chosen ? selectedDay : undefined}
                    role="radio"
                    aria-label={fullDate(day)}
                    aria-checked={chosen}
                    aria-disabled={past}
                    disabled={past}
                    onPress={() => setSelected(day)}
                    style={[styles.cell, chosen && styles.chosen]}
                  >
                    <Text
                      variant={chosen ? 'bodyStrong' : 'body'}
                      color={chosen ? 'onPrimary' : past ? 'onDisabled' : 'text'}
                      maxFontSizeMultiplier={1.4}
                      style={past && styles.past}
                    >
                      {day.getDate()}
                    </Text>
                  </Touchable>
                )
              })}
            </View>
          ))}
        </View>
      </View>
      <Text variant="label" color={selected ? 'text' : 'muted'} style={styles.summary}>
        {selected ? fullDate(selected) : words.date.none}
      </Text>
      <View style={styles.actions}>
        <Button label={words.date.confirm} onPress={() => selected && onConfirm(selected)} disabled={!selected} />
        <Button variant="text" label={words.cancel} onPress={onCancel} />
      </View>
    </Dialog>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  month: { flexDirection: 'row', alignItems: 'center' },
  monthName: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  cell: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  chosen: { backgroundColor: colors.primary },
  past: { opacity: 0.5 },
  summary: { textAlign: 'center' },
  actions: { gap: spacing[4] },
}))
