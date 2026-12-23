import { useState } from 'react'
import { View } from 'react-native'
import { Dialog } from '../../internal/Dialog'
import { Touchable } from '../../internal/Touchable'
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

const hourOptions = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const minuteOptions = Array.from({ length: 12 }, (_, index) => index * 5)
const twoDigits = (value: number) => String(value).padStart(2, '0')

export function TimePicker(props: TimePickerProps) {
  return props.visible ? <OpenTimePicker {...props} /> : null
}

/** Hours and minutes to tap, without typing or turning wheels. Minutes go five by five. */
function OpenTimePicker({ visible, title = 'Choose a time', onConfirm, onCancel, ...initial }: TimePickerProps) {
  const styles = useStyles()
  const [hours, setHours] = useState(initial.hours)
  const [minutes, setMinutes] = useState(initial.minutes)
  const half = hours < 12 ? 'AM' : 'PM'
  const hour = hours % 12 || 12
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
        label="Hour"
        options={hourOptions}
        value={hour}
        describe={String}
        onChange={(next) => setHours((current) => (next % 12) + (current < 12 ? 0 : 12))}
      />
      <Options label="Minutes" options={minuteOptions} value={minutes} describe={twoDigits} onChange={setMinutes} />
      <SegmentedControl
        label="Morning or afternoon"
        options={[
          { value: 'AM', label: 'AM' },
          { value: 'PM', label: 'PM' },
        ]}
        value={half}
        onChange={(next) => setHours((current) => (current % 12) + (next === 'PM' ? 12 : 0))}
      />
      <Text variant="title" aria-live="polite" style={styles.summary}>
        {`${hour}:${twoDigits(minutes)} ${half}`}
      </Text>
      <View style={styles.actions}>
        <Button label="Use this time" onPress={() => onConfirm(hours, minutes)} />
        <Button variant="text" label="Cancel" onPress={onCancel} />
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
        {[options.slice(0, 6), options.slice(6)].map((row, index) => (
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
