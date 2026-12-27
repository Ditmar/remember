import { Pressable, View } from 'react-native'
import { Icon, makeStyles, Text } from '@/design-system'
import { useTexts } from '@/ui/ServicesProvider'

/** Looks like a place to write, and opens the screen where people do. */
export function WriteBox({ draft, onPress }: { draft: string | undefined; onPress: () => void }) {
  const styles = useStyles()
  const { home: t } = useTexts()
  const title = draft ? t.draft : t.write
  const text = draft || t.writeHint
  return (
    <Pressable
      role="button"
      aria-label={`${title} ${text}`}
      onPress={onPress}
      style={({ pressed }) => [styles.box, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text color="muted">{title}</Text>
        <Text variant="small" color={draft ? 'text' : 'muted'} numberOfLines={2}>
          {text}
        </Text>
      </View>
      <View style={styles.icon}>
        <Icon name="edit" color="primaryOnTint" />
      </View>
    </Pressable>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes, elevation }) => ({
  box: {
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[12],
    padding: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.navigation,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.subtle,
  },
  pressed: { backgroundColor: colors.tint },
  text: { flex: 1, gap: spacing[8] },
  icon: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
    backgroundColor: colors.tint,
  },
}))
