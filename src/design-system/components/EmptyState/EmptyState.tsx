import { View } from 'react-native'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/paths'
import { useCardStyles } from '../../internal/surfaces'
import { makeStyles } from '../../theme/ThemeProvider'
import { Button } from '../Button/Button'
import { Text } from '../Text/Text'

export interface EmptyStateProps {
  title: string
  /** What the person can do next. */
  message: string
  icon?: IconName
  action?: { label: string; onPress: () => void }
}

export function EmptyState({ title, message, icon = 'note', action }: EmptyStateProps) {
  const card = useCardStyles()
  const styles = useStyles()
  return (
    <View style={[card.card, styles.card]}>
      <Icon name={icon} color="primary" />
      <Text variant="section" heading={2}>
        {title}
      </Text>
      <Text color="muted">{message}</Text>
      {action && <Button label={action.label} onPress={action.onPress} />}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ card: { padding: spacing[20], gap: spacing[12] } }))
