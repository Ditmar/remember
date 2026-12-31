import type { SpaceKind } from '@/domain/space'
import { useFlag, useTexts } from '@/ui/ServicesProvider'

/** The words for a household or for a company. Without `kind`, for what the person can have. */
export function useSpaceWords(kind?: SpaceKind) {
  const { spaces } = useTexts()
  const [households, companies] = [useFlag('households'), useFlag('companies')]
  if (kind) return kind === 'organization' ? { ...spaces, ...spaces.company } : spaces
  if (!companies) return spaces
  return households ? { ...spaces, ...spaces.both } : { ...spaces, ...spaces.company }
}
