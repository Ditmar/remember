import { CheckMark } from '../../internal/CheckMark'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import type { ColorName } from '../../tokens'

export interface CheckboxProps {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  /** Of the empty circle, to match what is next to it. */
  color?: ColorName
}

export function Checkbox({ label, checked, onCheckedChange, disabled = false, color = 'muted' }: CheckboxProps) {
  const styles = useStyles()
  return (
    <Touchable
      role="checkbox"
      aria-label={label}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onCheckedChange(!checked)}
      style={styles.target}
    >
      <CheckMark checked={checked} disabled={disabled} color={color} />
    </Touchable>
  )
}

const useStyles = makeStyles(({ sizes, radii }) => ({
  target: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
}))
