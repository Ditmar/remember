import { useEffect, useMemo, useRef } from 'react'
import { AccessibilityInfo, Platform, View, type ViewInstance } from 'react-native'
import { useCardStyles } from '../../internal/surfaces'
import { Touchable } from '../../internal/Touchable'
import { useLocale } from '../../locale/LocaleProvider'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'
import { addDays, addMonths, startOfDay, startOfMonth, weeksOf } from '../DatePicker/calendar'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export type DayMark = 'overdue' | 'today' | 'upcoming'

export interface MonthCalendarProps {
  /** The day whose content is being shown. The calendar opens on its month. */
  selected: Date
  today: Date
  /** What each day has, by the time at which that day starts. */
  marks: ReadonlyMap<number, DayMark>
  /** Beside the name of the month: "3 with a date". */
  summary?: string
  onSelect: (day: Date) => void
  /** Receives the first day of the month. */
  onMonthChange: (month: Date) => void
}

const looks: Record<DayMark, { color: ColorName; background: ColorName; dot: ColorName }> = {
  overdue: { color: 'dangerOnTint', background: 'dangerBg', dot: 'danger' },
  today: { color: 'warning', background: 'warningBg', dot: 'warning' },
  upcoming: { color: 'primaryOnTint', background: 'tint', dot: 'primary' },
}
const order: DayMark[] = ['overdue', 'today', 'upcoming']
const arrows: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
// Seven columns do not fit with larger numbers.
const maxFontSizeMultiplier = 1.4

const capitalized = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/** A month that shows which days have something. To choose a date, use `DatePicker`. */
export function MonthCalendar({ selected, today, marks, summary, onSelect, onMonthChange }: MonthCalendarProps) {
  const card = useCardStyles()
  const styles = useStyles()
  const { colors } = useTheme()
  const { locale, firstWeekday, words } = useLocale()
  const { weekdays, monthName, fullDate } = useMemo(() => {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    const thisYear = new Intl.DateTimeFormat(locale, { month: 'long' })
    const otherYear = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
    const day = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    return {
      // The first of November 2026 is a Sunday.
      weekdays: Array.from({ length: 7 }, (_, index) =>
        capitalized(weekday.format(new Date(2026, 10, 1 + firstWeekday + index)).replace('.', '')),
      ),
      monthName: (date: Date, now: Date) =>
        capitalized((date.getFullYear() === now.getFullYear() ? thisYear : otherYear).format(date)),
      fullDate: (date: Date) => capitalized(day.format(date)),
    }
  }, [locale, firstWeekday])
  const month = startOfMonth(selected)
  const selectedTime = startOfDay(selected).getTime()
  const todayTime = startOfDay(today).getTime()
  const selectedDay = useRef<ViewInstance>(null)
  const movedWithKeys = useRef(false)

  useEffect(() => {
    if (movedWithKeys.current) selectedDay.current?.focus()
    movedWithKeys.current = false
  }, [selectedTime])

  function show(next: Date) {
    onMonthChange(next)
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(monthName(next, today))
  }

  // With a keyboard, the arrows move through the days, as in any calendar.
  const withKeys: object | false = Platform.OS === 'web' && {
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const step = arrows[event.key]
      if (!step) return
      event.preventDefault()
      movedWithKeys.current = true
      onSelect(addDays(selected, step))
    },
  }

  return (
    <View style={[card.card, styles.calendar]}>
      <View style={styles.header}>
        <Text variant="screenTitle" heading={2} aria-live="polite" style={styles.month}>
          {monthName(month, today)}
        </Text>
        {summary !== undefined && (
          <Text variant="auxiliaryMedium" color="muted" style={styles.summary}>
            {summary}
          </Text>
        )}
        <View style={styles.arrows}>
          <IconButton icon="back" label={words.date.previous} onPress={() => show(addMonths(month, -1))} />
          <IconButton icon="chevron" label={words.date.next} onPress={() => show(addMonths(month, 1))} />
        </View>
      </View>
      <View style={styles.week} aria-hidden importantForAccessibility="no-hide-descendants">
        {weekdays.map((name) => (
          <View key={name} style={styles.weekday}>
            <Text variant="auxiliaryStrong" color="muted" numberOfLines={1} maxFontSizeMultiplier={maxFontSizeMultiplier}>
              {name}
            </Text>
          </View>
        ))}
      </View>
      <View role="radiogroup" aria-label={monthName(month, today)} {...withKeys}>
        {weeksOf(month, firstWeekday).map((week, index) => (
          <View key={index} style={styles.week}>
            {week.map((day, column) => {
              if (!day) return <View key={column} style={styles.cell} />
              const time = day.getTime()
              const mark = marks.get(time)
              const look = mark && looks[mark]
              const chosen = time === selectedTime
              const isToday = time === todayTime
              const color = look?.color ?? (isToday ? 'warning' : 'text')
              return (
                <Touchable
                  key={column}
                  ref={chosen ? selectedDay : undefined}
                  role="radio"
                  aria-label={[
                    fullDate(day),
                    isToday && words.marks.today,
                    mark && mark !== 'today' && words.marks[mark],
                  ]
                    .filter(Boolean)
                    .join('. ')}
                  aria-checked={chosen}
                  onPress={() => onSelect(day)}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.day,
                      look && { backgroundColor: colors[look.background] },
                      chosen && { borderColor: colors[look?.color ?? 'primary'] },
                    ]}
                  >
                    <Text
                      variant={look || chosen || isToday ? 'auxiliaryStrong' : 'auxiliaryMedium'}
                      color={color}
                      maxFontSizeMultiplier={maxFontSizeMultiplier}
                    >
                      {day.getDate()}
                    </Text>
                    {look && <View style={[styles.dot, { backgroundColor: colors[look.dot] }]} />}
                  </View>
                </Touchable>
              )
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend} aria-hidden importantForAccessibility="no-hide-descendants">
        {order.map((mark) => (
          <View key={mark} style={styles.meaning}>
            <View style={[styles.dot, { backgroundColor: colors[looks[mark].dot] }]} />
            <Text variant="auxiliaryMedium" color="muted">
              {words.marks[mark]}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  calendar: { paddingHorizontal: spacing[16], paddingBottom: spacing[8] },
  header: { minHeight: sizes.touch, flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  month: { flex: 1 },
  summary: { flexShrink: 1 },
  // The edge of the arrow, and not of its button, is in line with the days.
  arrows: { flexDirection: 'row', marginRight: -spacing[12] },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, alignItems: 'center', paddingBottom: spacing[4] },
  cell: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radii.badge },
  day: {
    minWidth: 34,
    minHeight: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.badge,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dot: { width: 5, height: 5, borderRadius: radii.full },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing[32],
    marginTop: spacing[8],
    paddingTop: spacing[8],
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
}))
