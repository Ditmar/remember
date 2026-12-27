import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export type Destination = 'home' | 'memories' | 'search'

export interface NavigationBarProps {
  current: Destination
  onSelect: (destination: Destination) => void
  onSave: () => void
}

const icons: Record<Destination, IconName> = { home: 'home', memories: 'note', search: 'search' }
// A bar cannot grow with very large text without covering the screen.
const maxFontSizeMultiplier = 1.4

export function NavigationBar({ current, onSelect, onSave }: NavigationBarProps) {
  const styles = useStyles()
  const words = useWords().navigation

  const tab = (destination: Destination) => {
    const icon = icons[destination]
    const label = words[destination]
    const selected = destination === current
    return (
      <Touchable
        role="tab"
        aria-label={label}
        aria-selected={selected}
        onPress={() => onSelect(destination)}
        style={styles.item}
      >
        <Icon name={icon} color={selected ? 'primary' : 'muted'} />
        <Text
          variant={selected ? 'auxiliaryStrong' : 'auxiliary'}
          color={selected ? 'primary' : 'muted'}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={maxFontSizeMultiplier}
        >
          {label}
        </Text>
      </Touchable>
    )
  }

  return (
    <View role="tablist" aria-label={words.main} style={styles.bar}>
      {tab('home')}
      {tab('memories')}
      <Touchable
        role="button"
        aria-label={words.saveMemory}
        onPress={onSave}
        style={styles.save}
        pressedStyle={styles.pressed}
      >
        <View style={styles.saveButton}>
          <Icon name="plus" color="onPrimary" />
        </View>
        <Text
          variant="auxiliaryStrong"
          color="primary"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={maxFontSizeMultiplier}
        >
          {words.save}
        </Text>
      </Touchable>
      {tab('search')}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes, elevation }) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[8],
    backgroundColor: colors.surface,
    borderRadius: radii.navigation,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.subtle,
  },
  item: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[4],
    borderRadius: radii.control,
  },
  // Rises above the bar, as in the design, so it takes no height from it.
  save: { flex: 1, marginTop: -spacing[32], alignItems: 'center', borderRadius: radii.navigation },
  saveButton: {
    width: sizes.saveButton,
    height: sizes.saveButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    ...elevation.floating,
  },
  pressed: { opacity: 0.8 },
}))
