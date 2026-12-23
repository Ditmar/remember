import { View } from 'react-native'
import { makeStyles } from '../theme/ThemeProvider'

/** The drawing of the switch. The position of the thumb tells its state without colour. */
export function SwitchTrack({ on, disabled = false }: { on: boolean; disabled?: boolean }) {
  const styles = useStyles()
  return (
    <View style={[styles.track, on && styles.trackOn, disabled && styles.trackDisabled, on && disabled && styles.trackOnDisabled]}>
      <View style={[styles.thumb, on && styles.thumbOn, disabled && styles.thumbDisabled]} />
    </View>
  )
}

const useStyles = makeStyles(({ colors, radii }) => ({
  track: {
    width: 52,
    height: 32,
    padding: 3,
    borderWidth: 1,
    borderRadius: radii.full,
    borderColor: colors.muted,
    backgroundColor: colors.border,
    alignItems: 'flex-start',
  },
  trackOn: { alignItems: 'flex-end', backgroundColor: colors.primary, borderColor: colors.primary },
  trackDisabled: { backgroundColor: colors.disabledBg, borderColor: colors.onDisabled, opacity: 0.5 },
  trackOnDisabled: { borderColor: colors.disabledBg },
  thumb: { width: 24, height: 24, borderRadius: radii.full, backgroundColor: colors.muted },
  thumbOn: { backgroundColor: colors.onPrimary },
  thumbDisabled: { backgroundColor: colors.onDisabled },
}))
