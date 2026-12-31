import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useWords } from '../../locale/LocaleProvider'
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
          <Text variant="bodyStrong" color="primary" heading={1} style={styles.title}>
            RECUERDA
          </Text>
          <IconButton icon="settings" variant="surface" label={words.settings} onPress={props.onOpenSettings} />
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

const useStyles = makeStyles(({ spacing, sizes }) => ({
  row: { minHeight: sizes.button, flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  title: { flex: 1 },
}))
