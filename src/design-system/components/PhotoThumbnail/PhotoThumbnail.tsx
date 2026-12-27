import { Image, type ImageSourcePropType, type StyleProp, View, type ViewStyle } from 'react-native'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'

export interface PhotoThumbnailProps {
  source: ImageSourcePropType
  /** What tells this photo from the others: "Photo 1 of 2". */
  label: string
  onPress?: () => void
  onRemove?: () => void
  /** The photo fills the width it is given. */
  style?: StyleProp<ViewStyle>
}

export function PhotoThumbnail({ source, label, onPress, onRemove, style }: PhotoThumbnailProps) {
  const styles = useStyles()
  const words = useWords().photo
  return (
    <View style={[styles.frame, style]}>
      {onPress ? (
        <Touchable role="button" aria-label={label} onPress={onPress} style={styles.photo}>
          <Image source={source} style={styles.photo} accessible={false} alt="" />
        </Touchable>
      ) : (
        <Image source={source} style={styles.photo} accessible alt={label} />
      )}
      {onRemove && (
        <IconButton
          icon="close"
          variant="surface"
          color="text"
          label={words.remove(label)}
          onPress={onRemove}
          style={styles.remove}
        />
      )}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  frame: { height: 112 },
  photo: { width: '100%', height: '100%', borderRadius: radii.row, backgroundColor: colors.tint },
  remove: { position: 'absolute', top: spacing[8], right: spacing[8] },
}))
