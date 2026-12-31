import * as Crypto from 'expo-crypto'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, IconButton, makeStyles, Notice, Text } from '@/design-system'
import type { DraftDocument } from '@/domain/draft'
import { MAX_DOCUMENTS } from '@/domain/facts'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'

interface DocumentFieldsProps {
  documents: DraftDocument[]
  onChange: (documents: DraftDocument[]) => void
  disabled: boolean
}

/** PDF and audio of the memory: as with the photos, they are only sent when it is saved. */
export function DocumentFields({ documents: current, onChange, disabled }: DocumentFieldsProps) {
  const styles = useStyles()
  const { documents } = useServices()
  const { form } = useTexts()
  const t = form.documents
  const allowed = useFlag('documents')
  const [failed, setFailed] = useState(false)
  const [picking, setPicking] = useState(false)
  if (current.length === 0 && !allowed) return null

  async function add() {
    setFailed(false)
    setPicking(true)
    try {
      const picked = await documents.choose()
      if (picked === 'other') setFailed(true)
      else if (picked) onChange([...current, { id: Crypto.randomUUID(), ...picked }])
    } catch {
      setFailed(true)
    } finally {
      setPicking(false)
    }
  }

  return (
    <View style={styles.group}>
      {current.length > 0 && (
        <Text variant="label" heading={3}>
          {t.title}
        </Text>
      )}
      {current.map(({ id, name }) => (
        <View key={id} style={styles.row}>
          <Text variant="small" style={styles.name}>
            {name || t.unnamed}
          </Text>
          <IconButton
            icon="close"
            color="muted"
            label={t.remove(name || t.unnamed)}
            onPress={() => onChange(current.filter((one) => one.id !== id))}
            disabled={disabled}
          />
        </View>
      ))}
      {failed && <Notice tone="error" title={t.failed.title} message={t.failed.message} />}
      {allowed && current.length < MAX_DOCUMENTS && (
        <Button variant="secondary" icon="document" label={t.add} onPress={() => void add()} disabled={disabled || picking} />
      )}
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  group: { gap: spacing[8] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { flex: 1 },
}))
