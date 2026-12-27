import { useSyncExternalStore } from 'react'
import { SegmentedControl, Text } from '@/design-system'
import type { LanguageChoice } from '@/language/language'
import { useServices, useTexts } from '@/ui/ServicesProvider'

/** One language for the app, for writing and for speaking. */
export function LanguageSettings() {
  const { language, voice } = useServices()
  const { languages: t } = useTexts()
  const choice = useSyncExternalStore(language.subscribe, language.getChoice, language.getChoice)
  // Each language is written in itself, so that anyone finds their own.
  const choices: { value: LanguageChoice; label: string }[] = [
    { value: 'phone', label: t.phone },
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Español' },
  ]
  return (
    <>
      <SegmentedControl label={t.label} options={choices} value={choice} onChange={language.choose} />
      <Text variant="auxiliary" color="muted">
        {t.hint}
        {voice.available && ` ${t.voice}`}
      </Text>
    </>
  )
}
