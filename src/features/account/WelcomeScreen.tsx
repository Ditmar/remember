import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { Button, makeStyles, Text } from '@/design-system'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'

export function WelcomeScreen() {
  const styles = useStyles()
  const router = useRouter()
  const { welcome: t } = useTexts()
  return (
    <AppScreen
      footer={
        <>
          <Button label={t.start} onPress={() => router.push('/sign-in')} />
          <Text variant="auxiliary" color="muted" style={styles.centered}>
            {t.tagline}
          </Text>
        </>
      }
    >
      <Text variant="bodyStrong" color="primary" style={styles.brand}>
        RECUERDA
      </Text>
      <Text variant="display" heading={1} maxFontSizeMultiplier={1.4}>
        {t.title}
      </Text>
      <Text color="muted">{t.intro}</Text>
      <View style={styles.example}>
        <View style={styles.memory}>
          <Text variant="auxiliaryStrong" color="primary">
            {t.example.label}
          </Text>
          <Text variant="bodyStrong">{t.example.memory}</Text>
        </View>
        <View style={styles.question}>
          <Text variant="bodyStrong">{t.example.question}</Text>
          <Text variant="auxiliary">{t.example.answer}</Text>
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
