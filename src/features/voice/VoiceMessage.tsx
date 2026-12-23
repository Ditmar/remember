import { Notice, SettingRow, Text } from '@/design-system'
import { useServices } from '@/ui/ServicesProvider'
import type { VoiceProblem } from '@/voice/voice'
import type { VoiceControl } from './useVoice'

const problems: Record<Exclude<VoiceProblem, 'blocked'>, { title: string; message: string }> = {
  silence: { title: 'We did not hear anything', message: 'Tap the microphone and speak close to your phone.' },
  offline: { title: 'We could not hear you', message: 'Your phone needs a connection for this. You can still write.' },
  language: { title: 'Your phone does not know that language', message: 'Choose another one in Settings, or write it.' },
  failed: { title: 'We could not hear you', message: 'Try again, or write it.' },
}

/** Says that it is listening, or why it could not. */
export function VoiceMessage({ voice }: { voice: VoiceControl }) {
  const { openSettings } = useServices().voice
  if (voice.active) {
    return (
      <Text variant="small" color="primary">
        {voice.state === 'starting' ? 'Getting the microphone ready…' : 'Listening… Tap the square when you finish.'}
      </Text>
    )
  }
  if (voice.problem === null) return null
  if (voice.problem === 'blocked') {
    return (
      <SettingRow
        icon="microphone"
        title="Recuerda cannot use the microphone"
        helper="Tap to allow it in the settings of your phone."
        onPress={openSettings}
      />
    )
  }
  return <Notice tone="warning" {...problems[voice.problem]} />
}
