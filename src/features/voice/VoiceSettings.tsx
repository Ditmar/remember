import { useSyncExternalStore } from 'react'
import { SegmentedControl, Text } from '@/design-system'
import { useServices } from '@/ui/ServicesProvider'
import type { VoiceLanguage } from '@/voice/languages'

const languages: { value: VoiceLanguage; label: string }[] = [
  { value: 'phone', label: 'My phone' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
]

export function VoiceSettings() {
  const { voice } = useServices()
  const language = useSyncExternalStore(voice.subscribe, voice.getLanguage, voice.getLanguage)
  return (
    <>
      <SegmentedControl label="Language you speak" options={languages} value={language} onChange={voice.setLanguage} />
      <Text variant="auxiliary" color="muted">
        The language you speak when you use the microphone. Your phone turns your voice into text. When it cannot do it
        alone, Apple or Google does it. Recuerda only gets the text.
      </Text>
    </>
  )
}
