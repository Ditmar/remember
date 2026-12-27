import { View } from 'react-native'
import type { IconName } from '../../icons/paths'
import { Icon } from '../../icons/Icon'
import { Touchable } from '../../internal/Touchable'
import { makeStyles } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export interface SuggestionChipProps {
  icon: IconName
  /** What pressing it does: "Add the date: Tomorrow · 9:00 AM". */
  label: string
  /** Also says where the suggestion comes from. */
  accessibilityLabel?: string
  onPress: () => void
  /** "Do not add the date". */
  dismissLabel: string
  onDismiss: () => void
  disabled?: boolean
}

/**
 * Something the app guessed from what the person wrote. It never applies by
 * itself: the person presses it, or dismisses it. The dashed border tells it
 * from what the person added.
 */
export function SuggestionChip({
  icon,
  label,
  accessibilityLabel,
  onPress,
  dismissLabel,
  onDismiss,
  disabled = false,
}: SuggestionChipProps) {
  const styles = useStyles()
  return (
    <View style={styles.chip}>
      <Touchable
        role="button"
        aria-label={accessibilityLabel ?? label}
        onPress={onPress}
        disabled={disabled}
        style={styles.main}
      >
        <Icon name={icon} color="primary" size={20} />
        <Text variant="label" style={styles.text}>
          {label}
        </Text>
      </Touchable>
      <IconButton icon="close" color="muted" label={dismissLabel} onPress={onDismiss} disabled={disabled} />
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: radii.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.tint,
  },
  main: {
    flexShrink: 1,
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    paddingVertical: spacing[8],
    paddingLeft: spacing[12],
    paddingRight: spacing[4],
    borderRadius: radii.control,
  },
  text: { flexShrink: 1 },
}))
