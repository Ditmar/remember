import { AppHeader, Text } from '@/design-system'
import type { Contacts } from '@/contacts/contacts'
import type { Memory } from '@/domain/memory'
import type { Suggestion } from '@/domain/suggestions'
import { AppScreen } from '@/ui/AppScreen'
import { useTexts } from '@/ui/ServicesProvider'
import { ChecklistCard } from './ChecklistCard'
import { ContactCard } from './ContactCard'

interface SuggestionScreenProps {
  /** As it was saved. */
  memory: Memory
  suggestion: Suggestion
  /** Whatever was decided. */
  onDone: () => void
}

/** What comes after saving a memory that the app can do something with. Each type of suggestion has its card. */
export function SuggestionScreen({ memory, suggestion, onDone }: SuggestionScreenProps) {
  const { suggestions: t } = useTexts()
  return (
    <AppScreen header={<AppHeader variant="back" title={t.title} onBack={onDone} />}>
      <Text color="muted" numberOfLines={3}>
        {`“${memory.text}”`}
      </Text>
      {suggestion.type === 'CREATE_CONTACT' ? (
        <ContactCard key={suggestion.id} suggestion={suggestion} onDone={onDone} />
      ) : (
        <ChecklistCard key={suggestion.id} suggestion={suggestion} memory={memory} onDone={onDone} />
      )}
    </AppScreen>
  )
}

/**
 * The first one that can be done. There is at most one for each memory. A list
 * needs an API that keeps them, and a memory without one that the person wrote.
 */
export const possibleSuggestion = (
  suggestions: readonly Suggestion[],
  { checklist }: Pick<Memory, 'checklist'>,
  contacts: Pick<Contacts, 'available'>,
): Suggestion | undefined =>
  suggestions.find(({ type }) => (type === 'CREATE_CONTACT' ? contacts.available : checklist?.length === 0))
