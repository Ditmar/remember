import { Notice, SettingRow, Text } from '@/design-system'
import { useServices, useTexts } from '@/ui/ServicesProvider'
import type { VoiceControl } from './useVoice'

/** Says that it is listening, or why it could not. */
export function VoiceMessage({ voice }: { voice: VoiceControl }) {
  const { openSettings } = useServices().voice
  const { voice: t } = useTexts()
  if (voice.active) {
    return (
      <Text variant="small" color="primary">
        {voice.state === 'starting' ? t.starting : t.listening}
      </Text>
    )
  }
  if (voice.problem === null) return null
  if (voice.problem === 'blocked') {
    return (
      <SettingRow
        icon="microphone"
        title={t.blocked.title}
        helper={t.blocked.message}
        onPress={openSettings}
      />
    )
  }
  return <Notice tone="warning" {...t.problems[voice.problem]} />
}
