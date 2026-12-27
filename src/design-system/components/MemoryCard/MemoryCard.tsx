import { Image, type ImageSourcePropType, View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { useLines } from '../../internal/largeText'
import { useCardStyles } from '../../internal/surfaces'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface MemoryCardProps {
  /** The original words, never rewritten. */
  text: string
  /** When it was saved, already written for the reader: "Nov 8 · 6:20 PM". */
  savedAt: string
  photo?: ImageSourcePropType
  onPress: () => void
}

export function MemoryCard({ text, savedAt, photo, onPress }: MemoryCardProps) {
  const card = useCardStyles()
  const styles = useStyles()
  const words = useWords().memory
  const lines = useLines(3)
  return (
    <Touchable
      role="button"
      aria-label={`${text}. ${savedAt}${photo ? `. ${words.withPhoto}` : ''}`}
      onPress={onPress}
      style={[card.card, styles.row, photo !== undefined && styles.withPhoto]}
    >
      {photo && <Image source={photo} style={styles.photo} accessible={false} alt="" />}
      <View style={styles.text}>
        <Text variant="bodyMedium" numberOfLines={lines}>
          {text}
        </Text>
        <Text variant="auxiliary" color="muted">
          {savedAt}
        </Text>
      </View>
      <Icon name="chevron" color="muted" />
    </Touchable>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    paddingVertical: spacing[12],
    paddingLeft: spacing[16],
    paddingRight: spacing[12],
  },
  withPhoto: { paddingLeft: spacing[12] },
  photo: { width: 56, height: 56, borderRadius: radii.row, backgroundColor: colors.tint },
  text: { flex: 1, gap: spacing[4] },
}))
