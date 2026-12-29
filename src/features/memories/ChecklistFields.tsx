import * as Crypto from 'expo-crypto'
import { type RefObject, useState } from 'react'
import { type TextInputInstance, View } from 'react-native'
import { Button, ChecklistItemField, makeStyles, Notice, Text } from '@/design-system'
import { type ChecklistEntry, MAX_ITEMS } from '@/domain/checklist'
import type { DraftErrors } from '@/domain/draft'
import { useTexts } from '@/ui/ServicesProvider'

interface ChecklistFieldsProps {
  entries: readonly ChecklistEntry[]
  onChange: (entries: ChecklistEntry[]) => void
  errors: DraftErrors
  disabled: boolean
  /** The field of each item, by its id. */
  fields: RefObject<Map<string, TextInputInstance>>
}

/** The list of a memory while it is written. Items without words are not saved. */
export function ChecklistFields({ entries, onChange, errors, disabled, fields }: ChecklistFieldsProps) {
  const styles = useStyles()
  const { form } = useTexts()
  const t = form.list
  const [added, setAdded] = useState<string>()
  const full = entries.length >= MAX_ITEMS

  /** Where people are writing, or at the end. */
  function add(index = entries.length) {
    const entry = { id: Crypto.randomUUID(), text: '', completed: false }
    setAdded(entry.id)
    onChange([...entries.slice(0, index), entry, ...entries.slice(index)])
  }
  const change = (id: string, changes: Partial<ChecklistEntry>) =>
    onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)))

  if (entries.length === 0) {
    return <Button variant="text" icon="plus" label={t.start} onPress={() => add()} disabled={disabled} />
  }
  return (
    <View style={styles.list}>
      <Text variant="label" heading={3}>
        {t.title}
      </Text>
      {entries.map(({ id, text, completed }, index) => {
        const name = text.trim() || t.item(index + 1)
        return (
          <ChecklistItemField
            key={id}
            ref={(field) => {
              if (field) fields.current.set(id, field)
              return () => void fields.current.delete(id)
            }}
            label={t.item(index + 1)}
            placeholder={t.placeholder}
            value={text}
            onChangeText={(value) => change(id, { text: value })}
            checked={completed}
            onCheckedChange={(checked) => change(id, { completed: checked })}
            checkLabel={t.done(name)}
            onRemove={() => onChange(entries.filter((entry) => entry.id !== id))}
            removeLabel={t.remove(name)}
            onSubmit={() => {
              if (text.trim() && !full) add(index + 1)
              else fields.current.get(id)?.blur()
            }}
            error={errors[`checklist.${id}`]}
            disabled={disabled}
            autoFocus={id === added}
          />
        )
      })}
      {errors.checklist !== undefined && <Notice tone="error" title={t.check} message={errors.checklist} />}
      {full ? (
        <Text variant="auxiliary" color="muted">
          {form.check.tooManyItems(MAX_ITEMS)}
        </Text>
      ) : (
        <Button variant="text" icon="plus" label={t.add} onPress={() => add()} disabled={disabled} />
      )}
    </View>
  )
}

const useStyles = makeStyles(({ spacing }) => ({ list: { gap: spacing[8] } }))
