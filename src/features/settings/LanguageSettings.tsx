import { useSyncExternalStore } from 'react'
import { SegmentedControl, Text } from '@/design-system'
import type { LanguageChoice } from '@/language/language'
import { useServices } from '@/ui/ServicesProvider'

const choices: { value: LanguageChoice; label: string }[] = [
  { value: 'phone', label: 'My phone' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
]

/** One language for writing and for speaking. */
export function LanguageSettings() {
  const { language, voice } = useServices()
  const choice = useSyncExternalStore(language.subscribe, language.getChoice, language.getChoice)
  return (
    <>
      <SegmentedControl label="Language you write in" options={choices} value={choice} onChange={language.choose} />
      <Text variant="auxiliary" color="muted">
        Your memories are saved in this language, so that searching finds them by their words: “llave” also finds
        “llaves”.
        {voice.available &&
          ' The microphone listens in it too. Your phone turns your voice into text. When it cannot do it alone, Apple or Google does it. Recuerda only gets the text.'}
      </Text>
    </>
  )
}
