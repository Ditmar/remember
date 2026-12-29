import * as Crypto from 'expo-crypto'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, makeStyles, Notice, PhotoThumbnail, Text } from '@/design-system'
import type { DraftPhoto } from '@/domain/draft'
import { MAX_PHOTOS } from '@/domain/memory'
import type { PickedPhoto } from '@/photos/photos'
import { useFlag, useServices, useTexts } from '@/ui/ServicesProvider'

interface PhotoFieldsProps {
  photos: DraftPhoto[]
  onChange: (photos: DraftPhoto[]) => void
  /** Shows the ways to add one. */
  adding: boolean
  /** One was added. */
  onAdded: () => void
  disabled: boolean
}

type Problem = 'blocked' | 'failed' | 'full'

/** Photos of the memory: they are only sent when it is saved. */
export function PhotoFields({ photos: current, onChange, adding, onAdded, disabled }: PhotoFieldsProps) {
  const styles = useStyles()
  const { photos } = useServices()
  const { form } = useTexts()
  const t = form.photos
  const allowed = useFlag('photos')
  const [problem, setProblem] = useState<Problem | null>(null)
  const [picking, setPicking] = useState(false)
  // With the feature off, the ones already saved can still be removed.
  if (current.length === 0 && !(allowed && adding)) return null
  const room = MAX_PHOTOS - current.length

  async function add(pick: () => Promise<PickedPhoto[] | 'blocked'>) {
    setProblem(null)
    setPicking(true)
    try {
      const picked = await pick()
      if (picked === 'blocked') return setProblem('blocked')
      if (picked.length > room) setProblem('full')
      onChange([...current, ...picked.slice(0, room).map(({ uri }) => ({ id: Crypto.randomUUID(), uri }))])
      if (picked.length > 0) onAdded()
    } catch {
      setProblem('failed')
    } finally {
      setPicking(false)
    }
  }

  const take = () =>
    add(async () => {
      const taken = await photos.take()
      return taken === 'blocked' ? taken : taken ? [taken] : []
    })

  const rows = pairs(current)
  return (
    <View style={styles.photos}>
      <Text variant="label" heading={3}>
        {t.title}
      </Text>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((photo) => {
            const label = t.label(current.indexOf(photo) + 1, current.length)
            return (
              <PhotoThumbnail
                key={photo.id}
                source={{ uri: photo.uri }}
                label={label}
                style={styles.photo}
                {...(!disabled && {
                  onRemove: () => {
                    setProblem(null)
                    onChange(current.filter(({ id }) => id !== photo.id))
                  },
                })}
              />
            )
          })}
          {row.length === 1 && <View style={styles.photo} />}
        </View>
      ))}
      {problem === 'blocked' && (
        <>
          <Notice tone="warning" icon="camera" title={t.blocked.title} message={t.blocked.message} />
          <Button variant="text" label={t.blocked.action} onPress={() => void photos.openSettings()} />
        </>
      )}
      {problem === 'failed' && <Notice tone="error" title={t.failed.title} message={t.failed.message} />}
      {problem === 'full' && <Notice tone="info" icon="camera" title={t.full(MAX_PHOTOS)} message={t.fullHelp} />}
      {allowed && adding && room > 0 && (
        <>
          <Button
            variant="secondary"
            icon="camera"
            label={t.take}
            onPress={() => void take()}
            disabled={disabled || picking}
          />
          <Button
            variant="secondary"
            icon="gallery"
            label={t.choose}
            onPress={() => void add(() => photos.choose(room))}
            disabled={disabled || picking}
          />
          <Text variant="small" color="muted">
            {t.helper(room)}
          </Text>
        </>
      )}
    </View>
  )
}

function pairs<T>(items: T[]): [T, ...T[]][] {
  const rows: [T, ...T[]][] = []
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2) as [T, ...T[]])
  }
  return rows
}

const useStyles = makeStyles(({ spacing }) => ({
  photos: { gap: spacing[12] },
  row: { flexDirection: 'row', gap: spacing[12] },
  photo: { flex: 1, height: 140 },
}))
