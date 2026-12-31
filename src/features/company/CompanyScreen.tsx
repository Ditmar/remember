import { type Href, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { AppHeader, EmptyState, makeStyles, Skeleton, Text } from '@/design-system'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { useGoBack } from '@/ui/useGoBack'
import { useSpaces } from '../spaces/queries'
import { useCompanySpace } from './queries'

interface CompanyScreenProps {
  title: string
  /** Where to go back when the app was opened here. */
  parent?: Href
  footer?: ReactNode
  children: ReactNode
}

/** What all the screens of a company share. They are always about the one that was chosen at the start. */
export function CompanyScreen({ title, parent = '/', footer, children }: CompanyScreenProps) {
  const router = useRouter()
  const goBack = useGoBack(parent)
  const { company: t } = useTexts()
  const { isCompany } = useCompanySpace()
  const { isLoading } = useSpaces()
  return (
    <AppScreen header={<AppHeader variant="back" title={title} onBack={goBack} />} {...(isCompany && footer ? { footer } : {})}>
      {isCompany ? (
        children
      ) : isLoading ? (
        <Skeleton />
      ) : (
        <EmptyState icon="document" title={t.noCompany.title} message={t.noCompany.message} action={{ label: t.noCompany.action, onPress: () => router.dismissTo('/') }} />
      )}
    </AppScreen>
  )
}

export const Title = ({ children }: { children: string }) => (
  <Text variant="section" heading={2}>
    {children}
  </Text>
)

export const Muted = ({ children }: { children: string }) => (
  <Text variant="small" color="muted">
    {children}
  </Text>
)

export function Card({ children }: { children: ReactNode }) {
  return <View style={useStyles().card}>{children}</View>
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: { gap: spacing[12], padding: spacing[16], backgroundColor: colors.surface, borderRadius: radii.card, borderWidth: 1, borderColor: colors.border },
}))
