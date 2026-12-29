import { Pressable, View } from 'react-native'
import { IconButton, makeStyles, Text } from '@/design-system'
import { useFlag, useTexts } from '@/ui/ServicesProvider'

interface WriteBoxProps {
  draft: string | undefined
  /** `add`: what the new memory starts with. */
  onPress: (add?: 'photo' | 'date') => void
}

/** Looks like a place to write, and opens the screen where people do. */
export function WriteBox({ draft, onPress }: WriteBoxProps) {
  const styles = useStyles()
  const { home: t } = useTexts()
  const photos = useFlag('photos')
  const title = draft ? t.draft : t.write
  const text = draft || t.writeHint
  return (
    <View style={styles.box}>
      <Pressable
        role="button"
        aria-label={`${title} ${text}`}
        onPress={() => onPress()}
        style={({ pressed }) => [styles.text, pressed && styles.pressed]}
      >
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" color={draft ? 'text' : 'muted'} numberOfLines={2}>
          {text}
        </Text>
      </Pressable>
      <View style={styles.actions}>
        {photos && <IconButton icon="camera" variant="tinted" label={t.withPhoto} onPress={() => onPress('photo')} />}
        <IconButton icon="calendar" variant="tinted" label={t.withDate} onPress={() => onPress('date')} />
      </View>
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  box: {
    minHeight: 92,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingRight: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.navigation,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { backgroundColor: colors.tint },
  text: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing[4],
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[16],
    borderRadius: radii.navigation,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
}))
