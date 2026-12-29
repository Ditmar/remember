import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { makeStyles } from '../../theme/ThemeProvider'
import { Text } from '../Text/Text'

export interface SuggestionCardProps {
  icon: IconName
  /** The question: "Save this contact too?" */
  title: string
  message: string
  /** What the person can correct, then the button that accepts it and the one that dismisses it. */
  children: ReactNode
}

/**
 * Something the app offers to do with what the person saved, to correct,
 * accept or dismiss. The dashed border says it is a guess, as in `SuggestionChip`.
 */
export function SuggestionCard({ icon, title, message, children }: SuggestionCardProps) {
  const styles = useStyles()
  return (
    <View role="group" aria-label={title} style={styles.card}>
      <View style={styles.heading}>
        <Icon name={icon} color="primary" />
        <Text variant="section" heading={2} style={styles.title}>
          {title}
        </Text>
      </View>
      <Text variant="small" color="muted">
        {message}
      </Text>
      {children}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: {
    gap: spacing[16],
    padding: spacing[16],
    borderRadius: radii.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing[12] },
  title: { flex: 1 },
}))
