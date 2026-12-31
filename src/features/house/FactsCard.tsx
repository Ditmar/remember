import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, ChoiceChips, DatePicker, IconButton, makeStyles, Notice, Text, TextField } from '@/design-system'
import { dayOf, type Fact, isDay, type SayableKind, sayableKinds, valueOfDay, valueToSay } from '@/domain/facts'
import type { Memory } from '@/domain/memory'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { rememberChange } from '../memories/queries'
import { WarrantyNotice } from './WarrantyNotice'

/** The oldest purchase that can be chosen. */
const OLDEST = new Date(1990, 0, 1)

interface FactsCardProps {
  memory: Memory
  canEdit: boolean
}

/** What is known of a memory, where it comes from, and what a person still has to say if it is right. */
export function FactsCard({ memory, canEdit }: FactsCardProps) {
  const styles = useStyles()
  const client = useQueryClient()
  const { memories } = useServices()
  const { facts: t, house, dates } = useTexts()
  const [working, setWorking] = useState(false)
  const [failed, setFailed] = useState(false)
  const { id, facts, warranty, conflicts } = memory
  const nameOf = (kind: string) => t.names[kind] ?? kind
  const show = ({ kind, value }: Fact) => (isDay(kind) ? dates.formatLongDay(dayOf(value)) : value)

  async function change(request: () => Promise<Memory>): Promise<boolean> {
    setWorking(true)
    setFailed(false)
    try {
      await rememberChange(client, await request())
      return true
    } catch {
      setFailed(true)
      return false
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      {warranty && <WarrantyNotice warranty={warranty} />}
      {conflicts.length > 0 && <Notice tone="warning" title={house.conflict} message={house.conflictHelp(conflicts.map(nameOf).join(', '))} />}
      {facts.length > 0 && (
        <View style={styles.card}>
          <Text variant="label" heading={2}>
            {t.title}
          </Text>
          {facts.map((fact) => {
            const what = `${nameOf(fact.kind)}: ${show(fact)}`
            const from = [t.from[fact.source.type], fact.source.page && t.page(fact.source.page)].filter(Boolean).join(', ')
            return (
              <View key={fact.id} style={styles.row}>
                <View style={styles.text}>
                  <Text variant="small">{what}</Text>
                  <Text variant="auxiliary" color="muted">
                    {fact.status === 'confirmed' ? from : `${from} · ${t.proposed}`}
                  </Text>
                </View>
                {canEdit && fact.status !== 'confirmed' && (
                  <IconButton icon="check" variant="tinted" label={t.confirm(what)} disabled={working} onPress={() => void change(() => memories.confirmFact(id, fact.id))} />
                )}
                {canEdit && (
                  <IconButton icon="close" color="muted" label={t.reject(what)} disabled={working} onPress={() => void change(() => memories.rejectFact(id, fact.id))} />
                )}
              </View>
            )
          })}
        </View>
      )}
      {failed && <Notice tone="error" title={t.failed} />}
      {canEdit && <AddFact working={working} onSay={(kind, value) => change(() => memories.sayFact(id, kind, value))} />}
    </>
  )
}

/** For what no paper says, or when nothing reads it. */
function AddFact({ working, onSay }: { working: boolean; onSay: (kind: SayableKind, value: string) => Promise<boolean> }) {
  const styles = useStyles()
  const now = useNow()
  const { facts: t } = useTexts()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<SayableKind | null>(null)
  const [written, setWritten] = useState('')
  const [wrong, setWrong] = useState(false)
  if (!open) return <Button variant="text" icon="plus" label={t.add} onPress={() => setOpen(true)} />

  async function say(value: string | null) {
    if (!kind || value === null) return setWrong(true)
    if (await onSay(kind, value)) {
      setOpen(false)
      setKind(null)
      setWritten('')
    }
  }
  return (
    <View style={styles.card}>
      <Text variant="label" heading={2}>
        {t.which}
      </Text>
      <ChoiceChips
        label={t.which}
        options={sayableKinds.map((value) => ({ value, label: t.names[value] ?? value }))}
        value={kind}
        onChange={(next) => {
          setKind(next)
          setWritten('')
          setWrong(false)
        }}
        disabled={working}
      />
      {kind && !isDay(kind) && (
        <>
          <TextField
            label={t.names[kind] ?? t.value}
            value={written}
            onChangeText={(value) => {
              setWritten(value)
              setWrong(false)
            }}
            {...(kind === 'warranty_months' && { placeholder: t.months, inputMode: 'numeric' })}
            {...(kind === 'total' && { placeholder: t.total })}
            {...(wrong && { error: t.wrong })}
            disabled={working}
          />
          <Button label={t.save} onPress={() => void say(valueToSay(kind, written))} loading={working} />
        </>
      )}
      <DatePicker
        visible={kind !== null && isDay(kind)}
        {...(kind && { title: t.names[kind] ?? t.value })}
        value={now}
        min={OLDEST}
        onConfirm={(day) => void say(valueOfDay(day))}
        onCancel={() => setKind(null)}
      />
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  card: {
    gap: spacing[12],
    padding: spacing[16],
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[8] },
  text: { flex: 1, gap: spacing[4] },
}))
