import { IconButton } from '@/design-system'
import { useTexts } from '@/ui/ServicesProvider'
import type { VoiceControl } from './useVoice'

interface VoiceButtonProps {
  voice: VoiceControl
  /** What it does, for screen readers. */
  label: string
  disabled?: boolean
}

export function VoiceButton({ voice, label, disabled = false }: VoiceButtonProps) {
  const { voice: t } = useTexts()
  return (
    <IconButton
      icon={voice.active ? 'stop' : 'microphone'}
      variant={voice.active ? 'solid' : 'tinted'}
      label={voice.active ? t.stop : label}
      onPress={voice.toggle}
      disabled={disabled}
    />
  )
}
