import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles, useTheme } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export type DetailKind = 'photo' | 'person' | 'place' | 'item'

export interface DetailChipProps {
  kind: DetailKind
  /** What the person typed. Without it, the chip invites them to add the detail. */
  value?: string
  /** Adds or edits the detail. Without it, the chip only informs. */
  onPress?: () => void
  onRemove?: () => void
  /** Shares the width of a row with the other chips. */
  fill?: boolean
}

const icons: Record<DetailKind, IconName> = { photo: 'camera', person: 'person', place: 'place', item: 'item' }

/** A detail the person adds by hand. The app never fills it in. */
export function DetailChip({ kind, value, onPress, onRemove, fill = false }: DetailChipProps) {
  const styles = useStyles()
  const { sizes } = useTheme()
  const words = useWords().detail
  const icon = icons[kind]
  const label = words[kind]
  const content = (
    <>
      <Icon
        name={icon}
        color={!value ? 'text' : onRemove ? 'primary' : 'primaryOnTint'}
        size={value ? 20 : sizes.iconSmall}
      />
      <Text variant={value ? 'label' : 'auxiliaryStrong'} style={styles.text}>
        {value ?? label}
      </Text>
    </>
  )
  const name = value ? `${label}: ${value}` : words.add(label)
  const removable = value !== undefined && value !== '' && onRemove
  // Alone, it is the chip itself. Inside another view that also grows, iOS
  // would make a row of chips as tall as if each one had its own line.
  const style = removable
    ? [styles.main, fill && styles.mainFill]
    : [styles.chip, styles.main, styles.tinted, fill && styles.mainFill]
  const main = onPress ? (
    <Touchable role="button" aria-label={name} onPress={onPress} style={style}>
      {content}
    </Touchable>
  ) : (
    <View accessible aria-label={name} style={style}>
      {content}
    </View>
  )
  if (!removable) return main
  return (
    <View style={[styles.chip, styles.filled, fill && styles.fill]}>
      {main}
      <IconButton icon="close" color="muted" label={words.remove(label, value)} onPress={onRemove} />
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  chip: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%', borderRadius: radii.control },
  fill: { flexGrow: 1 },
  tinted: { backgroundColor: colors.tint },
  filled: {
    backgroundColor: colors.surface,
    outlineWidth: 1,
    outlineOffset: -1,
    outlineStyle: 'solid',
    outlineColor: colors.primary,
  },
  main: {
    flexShrink: 1,
    minHeight: sizes.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    paddingVertical: spacing[8],
    paddingLeft: spacing[12],
    paddingRight: spacing[16],
    borderRadius: radii.control,
  },
  mainFill: { flexGrow: 1, justifyContent: 'center' },
  text: { flexShrink: 1 },
}))
