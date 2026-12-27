import { View } from 'react-native'
import { Dialog } from '../../internal/Dialog'
import { useWords } from '../../locale/LocaleProvider'
import { makeStyles } from '../../theme/ThemeProvider'
import { Button } from '../Button/Button'
import { Text } from '../Text/Text'

export interface ConfirmationDialogProps {
  visible: boolean
  /** The question: "Delete this memory?" */
  title: string
  message: string
  /** The consequence that matters most: "You cannot undo this." */
  warning?: string | undefined
  /** The verb of the action: "Delete", not "Yes". */
  confirmLabel: string
  cancelLabel?: string
  confirming?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Only for what cannot be undone. The safe option comes first. */
export function ConfirmationDialog({
  visible,
  title,
  message,
  warning,
  confirmLabel,
  cancelLabel,
  confirming = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const styles = useStyles()
  const words = useWords()
  // Once the action is under way it is too late to go back.
  const cancel = () => {
    if (!confirming) onCancel()
  }
  return (
    <Dialog
      role="alertdialog"
      visible={visible}
      title={title}
      onRequestClose={cancel}
      text={
        <>
          <Text variant="dialogTitle" heading={2}>
            {title}
          </Text>
          <Text>{message}</Text>
          {warning !== undefined && (
            <Text variant="small" color="danger" aria-live="polite">
              {warning}
            </Text>
          )}
        </>
      }
    >
      <View style={styles.actions}>
        <Button variant="secondary" label={cancelLabel ?? words.cancel} onPress={cancel} disabled={confirming} />
        <Button variant="danger" label={confirmLabel} onPress={onConfirm} loading={confirming} />
      </View>
    </Dialog>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ actions: { gap: spacing[12] } }))
