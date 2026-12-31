import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { Touchable } from '../../internal/Touchable'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export type Destination = 'home' | 'memories' | 'search' | 'settings'

export interface NavigationBarProps {
  current: Destination
  onSelect: (destination: Destination) => void
  onSave: () => void
}

const icons: Record<Destination, IconName> = { home: 'homeFilled', memories: 'grid', search: 'bars', settings: 'gear' }
// A bar cannot grow with very large text without covering the screen.
const maxFontSizeMultiplier = 1.4

/** Two places on each side, and saving in the middle. */
export function NavigationBar({ current, onSelect, onSave }: NavigationBarProps) {
  const styles = useStyles()
  const words = useWords().navigation

  const tab = (destination: Destination) => {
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
        <View style={[styles.icon, selected && styles.selected]}>
          <Icon name={icons[destination]} size={22} color={selected ? 'primaryOnTint' : 'muted'} />
        </View>
        <Text
          variant={selected ? 'auxiliaryStrong' : 'auxiliaryMedium'}
          color={selected ? 'primaryOnTint' : 'muted'}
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
        style={[styles.item, styles.save]}
        pressedStyle={styles.pressed}
      >
        <View style={styles.saveButton}>
          <Icon name="plus" color="onPrimary" />
        </View>
        <Text
          variant="auxiliaryStrong"
          color="primaryOnTint"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={maxFontSizeMultiplier}
        >
          {words.save}
        </Text>
      </Touchable>
      {tab('search')}
      {tab('settings')}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii, sizes }) => ({
  bar: { flexDirection: 'row', paddingTop: spacing[8], paddingHorizontal: 3, backgroundColor: colors.surface },
  item: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    gap: spacing[4],
    borderRadius: radii.control,
  },
  icon: { width: 45, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radii.control },
  selected: { backgroundColor: colors.tint },
  // A little higher than the others, as in the design.
  save: { marginTop: -spacing[4], gap: 2 },
  saveButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.note,
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.8 },
}))
