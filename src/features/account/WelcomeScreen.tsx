import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { Button, makeStyles, Text } from '@/design-system'
import { AppScreen } from '@/ui/AppScreen'

export function WelcomeScreen() {
  const styles = useStyles()
  const router = useRouter()
  return (
    <AppScreen
      footer={
        <>
          <Button label="Get started" onPress={() => router.push('/sign-in')} />
          <Text variant="auxiliary" color="muted" style={styles.centered}>
            Your personal memory, always with you.
          </Text>
        </>
      }
    >
      <Text variant="bodyStrong" color="primary" style={styles.brand}>
        RECUERDA
      </Text>
      <Text variant="display" heading={1} maxFontSizeMultiplier={1.4}>
        What matters deserves to be remembered.
      </Text>
      <Text color="muted">Save small details of your day, and find them when you need them.</Text>
      <View style={styles.example}>
        <View style={styles.memory}>
          <Text variant="auxiliaryStrong" color="primary">
            For when you need it
          </Text>
          <Text variant="bodyStrong">I left a copy of the keys in the blue box.</Text>
        </View>
        <View style={styles.question}>
          <Text variant="bodyStrong">Where did I leave the keys?</Text>
          <Text variant="auxiliary">Saved by you. One question away.</Text>
        </View>
      </View>
    </AppScreen>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  brand: { paddingVertical: spacing[12] },
  centered: { textAlign: 'center' },
  example: { gap: spacing[8], padding: spacing[16], borderRadius: radii.navigation, backgroundColor: colors.tint },
  memory: { gap: spacing[12], padding: spacing[16], borderRadius: radii.row, backgroundColor: colors.surface },
  question: { gap: spacing[12], padding: spacing[8] },
}))
