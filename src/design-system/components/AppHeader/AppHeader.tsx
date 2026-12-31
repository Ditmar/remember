import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useWords } from '../../locale/LocaleProvider'
import { BrandMark } from '../../icons/BrandMark'
import { makeStyles } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export type AppHeaderProps =
  | { variant: 'home'; onOpenSettings: () => void }
  | { variant: 'title'; title: string }
  /** `action`: a button at the end. */
  | { variant: 'back'; title: string; onBack: () => void; action?: ReactNode }

export function AppHeader(props: AppHeaderProps) {
  const styles = useStyles()
  const words = useWords()
  return (
    <View style={styles.row}>
      {props.variant === 'back' && <IconButton icon="back" label={words.back} onPress={props.onBack} />}
      {props.variant === 'home' ? (
        <>
          <BrandMark />
          <View style={styles.title}>
            <Text variant="screenTitle" heading={1} style={styles.name}>
              RECUERDA
            </Text>
            <Text variant="auxiliary" color="muted">
              {words.tagline}
            </Text>
          </View>
          <IconButton icon="personFilled" variant="tinted" label={words.settings} onPress={props.onOpenSettings} style={styles.round} />
        </>
      ) : (
        <Text variant="screenTitle" heading={1} style={styles.title}>
          {props.title}
        </Text>
      )}
      {props.variant === 'back' && props.action}
    </View>
  )
}

const useStyles = makeStyles(({ spacing, sizes, radii }) => ({
  row: { minHeight: sizes.button, flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  title: { flex: 1 },
  name: { letterSpacing: 1.4 },
  round: { borderRadius: radii.full },
}))
