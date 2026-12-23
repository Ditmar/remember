import { IconButton } from '@/design-system'
import type { VoiceControl } from './useVoice'

interface VoiceButtonProps {
  voice: VoiceControl
  /** What it does, for screen readers. */
  label: string
  disabled?: boolean
}

export function VoiceButton({ voice, label, disabled = false }: VoiceButtonProps) {
  return (
    <IconButton
      icon={voice.active ? 'stop' : 'microphone'}
      variant={voice.active ? 'solid' : 'tinted'}
      label={voice.active ? 'Stop listening' : label}
      onPress={voice.toggle}
      disabled={disabled}
    />
  )
}
