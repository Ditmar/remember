import { View } from 'react-native'
import { makeStyles } from '../../theme/ThemeProvider'
import { Button } from '../Button/Button'
import { Notice } from '../Notice/Notice'

export interface ErrorStateProps {
  title: string
  /** Say what is still safe and what to do. */
  message: string
  onRetry: () => void
  retryLabel?: string
  retrying?: boolean
}

export function ErrorState({ title, message, onRetry, retryLabel = 'Try again', retrying = false }: ErrorStateProps) {
  const styles = useStyles()
  return (
    <View style={styles.container}>
      <Notice tone="error" title={title} message={message} />
      <Button label={retryLabel} onPress={onRetry} loading={retrying} />
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ container: { gap: spacing[16] } }))
