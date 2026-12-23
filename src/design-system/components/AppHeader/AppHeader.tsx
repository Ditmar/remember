import { View } from 'react-native'
import { makeStyles } from '../../theme/ThemeProvider'
import { IconButton } from '../IconButton/IconButton'
import { Text } from '../Text/Text'

export type AppHeaderProps =
  | { variant: 'home'; onOpenSettings: () => void }
  | { variant: 'title'; title: string }
  | { variant: 'back'; title: string; onBack: () => void }

export function AppHeader(props: AppHeaderProps) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      {props.variant === 'back' && <IconButton icon="back" label="Back" onPress={props.onBack} />}
      {props.variant === 'home' ? (
        <>
          <Text variant="bodyStrong" color="primary" heading={1} style={styles.title}>
            RECUERDA
          </Text>
          <IconButton icon="settings" variant="surface" label="Settings" onPress={props.onOpenSettings} />
        </>
      ) : (
        <Text variant="screenTitle" heading={1} style={styles.title}>
          {props.title}
        </Text>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ spacing, sizes }) => ({
  row: { minHeight: sizes.button, flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  title: { flex: 1 },
}))
