import { type Ref, useState } from 'react'
import { type TextInputInstance, View } from 'react-native'
import { DetailChip, makeStyles, Text, TextField } from '@/design-system'
import type { Draft, DraftErrors } from '@/domain/draft'
import { type DetailName, detailNames, offeredDetails } from '@/domain/memory'
import { useTexts } from '@/ui/ServicesProvider'

interface DetailFieldsProps {
  draft: Draft
  errors: DraftErrors
  onChange: (changes: Partial<Draft>) => void
  /** Offers the item too. */
  withItem?: boolean
  /** Opens the ways to add a photo. Without it, no photo can be added now. */
  onAddPhoto?: (() => void) | undefined
  disabled: boolean
  refs: Record<DetailName, Ref<TextInputInstance>>
}

/** Details that people write by hand. A chip opens its field; one with something in it stays open. */
export function DetailFields({ draft, errors, onChange, withItem = false, onAddPhoto, disabled, refs }: DetailFieldsProps) {
  const styles = useStyles()
  const { form: t } = useTexts()
  const fields = t.detail
  const [opened, setOpened] = useState<readonly DetailName[]>(() => detailNames.filter((name) => draft[name] !== ''))
  const isOpen = (name: DetailName) => opened.includes(name) || draft[name] !== ''
  const closed = (withItem ? detailNames : offeredDetails).filter((name) => !isOpen(name))
  return (
    <View style={styles.details}>
      <Text variant="label" heading={3}>
        {t.details}
      </Text>
      {detailNames.filter(isOpen).map((name) => (
        <TextField
          key={name}
          ref={refs[name]}
          label={fields[name].label}
          placeholder={fields[name].placeholder}
          value={draft[name]}
          onChangeText={(value) => {
            // Erasing it must not make the field disappear while it is in use.
            if (!opened.includes(name)) setOpened([...opened, name])
            onChange({ [name]: value })
          }}
          {...(errors[name] !== undefined && { error: errors[name] })}
          disabled={disabled}
          autoFocus={opened.at(-1) === name && draft[name] === ''}
          autoCapitalize="sentences"
        />
      ))}
      {(onAddPhoto || closed.length > 0) && (
        <View style={styles.chips}>
          {onAddPhoto && <DetailChip kind="photo" fill onPress={() => !disabled && onAddPhoto()} />}
          {closed.map((name) => (
            <DetailChip key={name} kind={name} fill onPress={() => !disabled && setOpened([...opened, name])} />
          ))}
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({
  details: { gap: spacing[12] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[8] },
}))
