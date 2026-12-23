import { SwitchTrack } from '../../internal/SwitchTrack'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'

export interface SwitchProps {
  /** What it turns on or off. */
  label: string
  value: boolean
  onValueChange: (value: boolean) => void
  disabled?: boolean
}

/** For a setting that applies at once. With a visible title, use SettingRow. */
export function Switch({ label, value, onValueChange, disabled = false }: SwitchProps) {
  const styles = useStyles()
  return (
    <Touchable
      role="switch"
      aria-label={label}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={styles.target}
    >
      <SwitchTrack on={value} disabled={disabled} />
    </Touchable>
  )
}

const useStyles = makeStyles(({ sizes, radii }) => ({
  target: { width: 52, height: sizes.touch, justifyContent: 'center', borderRadius: radii.navigation },
}))
