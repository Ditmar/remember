import { useState } from 'react'
import { View } from 'react-native'
import { Dialog } from '../../internal/Dialog'
import { Touchable } from '../../internal/Touchable'
import { useLocale } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Button } from '../Button/Button'
import { SegmentedControl } from '../SegmentedControl/SegmentedControl'
import { Text } from '../Text/Text'

export interface TimePickerProps {
  visible: boolean
  title?: string
  /** From 0 to 23. */
  hours: number
  minutes: number
  onConfirm: (hours: number, minutes: number) => void
  onCancel: () => void
}

const halfDay = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const wholeDay = Array.from({ length: 24 }, (_, index) => index)
const minuteOptions = Array.from({ length: 12 }, (_, index) => index * 5)
const twoDigits = (value: number) => String(value).padStart(2, '0')

export function TimePicker(props: TimePickerProps) {
  return props.visible ? <OpenTimePicker {...props} /> : null
}

/**
 * Hours and minutes to tap, without typing or turning wheels. Minutes go five
 * by five. The hours go to 12 or to 23, as the clock of the phone.
 */
function OpenTimePicker({ visible, title, onConfirm, onCancel, ...initial }: TimePickerProps) {
  const styles = useStyles()
  const { hour12, words: all } = useLocale()
  const words = all.time
  const [hours, setHours] = useState(initial.hours)
  const [minutes, setMinutes] = useState(initial.minutes)
  const half = hours < 12 ? 'AM' : 'PM'
  const hour = hour12 ? hours % 12 || 12 : hours
  const period = half === 'AM' ? words.am : words.pm
  title ??= words.title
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
      <Options
        label={words.hour}
        options={hour12 ? halfDay : wholeDay}
        value={hour}
        describe={String}
        onChange={(next) => setHours((current) => (hour12 ? (next % 12) + (current < 12 ? 0 : 12) : next))}
      />
      <Options label={words.minutes} options={minuteOptions} value={minutes} describe={twoDigits} onChange={setMinutes} />
      {hour12 && (
        <SegmentedControl
          label={words.period}
          options={[
            { value: 'AM', label: words.am },
            { value: 'PM', label: words.pm },
          ]}
          value={half}
          onChange={(next) => setHours((current) => (current % 12) + (next === 'PM' ? 12 : 0))}
        />
      )}
      <Text variant="title" aria-live="polite" style={styles.summary}>
        {hour12 ? `${hour}:${twoDigits(minutes)} ${period}` : `${twoDigits(hour)}:${twoDigits(minutes)}`}
      </Text>
      <View style={styles.actions}>
        <Button label={words.confirm} onPress={() => onConfirm(hours, minutes)} />
        <Button variant="text" label={all.cancel} onPress={onCancel} />
      </View>
    </Dialog>
  )
}

interface OptionsProps {
  label: string
  options: number[]
  value: number
  describe: (option: number) => string
  onChange: (option: number) => void
}

function Options({ label, options, value, describe, onChange }: OptionsProps) {
  const styles = useStyles()
  return (
    <View style={styles.group}>
      <Text variant="label" color="muted" aria-hidden>
        {label}
      </Text>
      <View role="radiogroup" aria-label={label}>
        {rowsOf(options).map((row, index) => (
          <View key={index} style={styles.row}>
            {row.map((option) => {
              const chosen = option === value
              return (
                <Touchable
                  key={option}
                  role="radio"
                  aria-label={`${label} ${describe(option)}`}
                  aria-checked={chosen}
                  onPress={() => onChange(option)}
                  style={[styles.option, chosen && styles.chosen]}
                >
                  <Text
                    variant={chosen ? 'bodyStrong' : 'body'}
                    color={chosen ? 'onPrimary' : 'text'}
                    maxFontSizeMultiplier={1.4}
                  >
                    {describe(option)}
                  </Text>
                </Touchable>
              )
            })}
          </View>
        ))}
      </View>
    </View>
  )
}

/** Six to a row. */
const rowsOf = (options: number[]) =>
  Array.from({ length: Math.ceil(options.length / 6) }, (_, row) => options.slice(row * 6, row * 6 + 6))

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  group: { gap: spacing[4] },
  row: { flexDirection: 'row' },
  option: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
  },
  chosen: { backgroundColor: colors.primary },
  summary: { textAlign: 'center' },
  actions: { gap: spacing[4] },
}))
