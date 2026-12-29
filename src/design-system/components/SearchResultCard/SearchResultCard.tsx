import { Image, type ImageSourcePropType, View } from 'react-native'
import { Icon } from '../../icons/Icon'
import { useLines } from '../../internal/largeText'
import { useCardStyles } from '../../internal/surfaces'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'
import { type HighlightRange, splitHighlights } from './highlights'

export interface SearchResultCardProps {
  /** The original words, never rewritten. */
  text: string
  /** The person or place that answers the question, as the API returns it. */
  highlights?: readonly HighlightRange[]
  /** Only for the first result. */
  bestMatch?: boolean
  /** The day it is about, already written for the reader: "Wednesday, Dec 30". */
  date?: string
  /** Already written for the reader: "Nov 8" and "6:20 PM". */
  savedOn: string
  savedTime: string
  photo?: ImageSourcePropType
  onPress: () => void
}

export function SearchResultCard({
  text,
  highlights = [],
  bestMatch = false,
  date,
  savedOn,
  savedTime,
  photo,
  onPress,
}: SearchResultCardProps) {
  const card = useCardStyles()
  const styles = useStyles()
  const words = useWords().result
  const lines = useLines(bestMatch ? 6 : 3)
  return (
    <Touchable
      role="button"
      aria-label={`${bestMatch ? `${words.best}. ` : ''}${text}. ${date ? `${date}. ` : ''}${words.savedOn(savedOn)}, ${savedTime}`}
      onPress={onPress}
      style={[card.card, styles.card, bestMatch && styles.best]}
    >
      {bestMatch && (
        <View style={styles.badge}>
          <Text variant="auxiliaryStrong">{words.best}</Text>
        </View>
      )}
      <Text variant={bestMatch ? 'title' : 'bodyMedium'} numberOfLines={lines}>
        {splitHighlights(text, highlights).map((part, index) =>
          part.highlighted ? (
            <Text key={index} variant={bestMatch ? 'title' : 'bodyMedium'} color="primary">
              {part.text}
            </Text>
          ) : (
            part.text
          ),
        )}
      </Text>
      {date !== undefined && (
        <View style={styles.date}>
          <Icon name="calendar" size={20} color="muted" />
          <Text variant="label" style={styles.dateText}>
            {date}
          </Text>
        </View>
      )}
      <View style={styles.divider} />
      <View style={styles.saved}>
        {photo && <Image source={photo} style={bestMatch ? styles.bestPhoto : styles.photo} accessible={false} alt="" />}
        <View style={styles.when}>
          <Text variant="label">{words.savedOn(savedOn)}</Text>
          <Text variant="auxiliary" color="muted">
            {savedTime}
          </Text>
        </View>
        <Icon name="chevron" color="muted" />
      </View>
    </Touchable>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: { padding: spacing[16], gap: spacing[16] },
  best: { borderRadius: radii.navigation },
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[12],
    borderRadius: radii.badge,
    backgroundColor: colors.tint,
  },
  date: { flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  dateText: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.border },
  saved: { flexDirection: 'row', alignItems: 'center', gap: spacing[12] },
  photo: { width: 48, height: 48, borderRadius: radii.control, backgroundColor: colors.tint },
  bestPhoto: { width: 68, height: 68, borderRadius: radii.row, backgroundColor: colors.tint },
  when: { flex: 1, gap: spacing[4] },
}))
