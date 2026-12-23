import { type Ref, useState } from 'react'
import { type TextInputInstance, View } from 'react-native'
import { DetailChip, makeStyles, Text, TextField } from '@/design-system'
import type { Draft, DraftErrors } from '@/domain/draft'
import { type DetailName, detailNames } from '@/domain/memory'

const fields: Record<DetailName, { label: string; placeholder: string }> = {
  person: { label: 'Person', placeholder: 'For example, Carlos' },
  place: { label: 'Place', placeholder: 'For example, the garage' },
  item: { label: 'Item', placeholder: 'For example, the ladder' },
}

interface DetailFieldsProps {
  draft: Draft
  errors: DraftErrors
  onChange: (changes: Partial<Draft>) => void
  disabled: boolean
  refs: Record<DetailName, Ref<TextInputInstance>>
}

/** Details that people write by hand. A chip opens its field; one with something in it stays open. */
export function DetailFields({ draft, errors, onChange, disabled, refs }: DetailFieldsProps) {
  const styles = useStyles()
  const [opened, setOpened] = useState<readonly DetailName[]>(() => detailNames.filter((name) => draft[name] !== ''))
  const isOpen = (name: DetailName) => opened.includes(name) || draft[name] !== ''
  const closed = detailNames.filter((name) => !isOpen(name))
  return (
    <View style={styles.details}>
      <Text variant="label" heading={3}>
        Optional details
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
      {closed.length > 0 && (
        <View style={styles.chips}>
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
