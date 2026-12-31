import { Text } from '@/design-system'
import type { Memory } from '@/domain/memory'
import { canManage, canWrite, nameOf } from '@/domain/space'
import { useSessionState, useTexts } from '@/ui/ServicesProvider'
import { useNow } from '@/ui/useNow'
import { useHousehold } from './queries'
import { useSpaceWords } from './useSpaceWords'

/** What the person can do with a memory. The API decides: this only hides the buttons that would not work. */
export function useAbilities({ shared }: Memory): { edit: boolean; delete: boolean } {
  const session = useSessionState()
  const { data } = useHousehold(shared?.spaceId ?? null)
  if (!shared) return { edit: true, delete: true }
  if (!data) return { edit: false, delete: false }
  const isMine = session.status === 'signedIn' && session.user.id === shared.authorId
  return { edit: canWrite(data), delete: canWrite(data) && (isMine || canManage(data)) }
}

/** Where it is, who wrote it and who sees it. Nothing in the personal space. */
export function SharedWith({ memory: { shared } }: { memory: Memory }) {
  const now = useNow()
  const { dates } = useTexts()
  const { data } = useHousehold(shared?.spaceId ?? null)
  const t = useSpaceWords(data?.kind)
  if (!shared || !data) return null
  const author = data.members.find(({ userId }) => userId === shared.authorId)
  const names = shared.with.flatMap((id) => data.members.filter(({ userId }) => userId === id).map(nameOf))
  const who = shared.visibility === 'selected' && names.length > 0 ? `${t.seenBy.selected.replace(/\.$/, '')}: ${names.join(', ')}.` : t.seenBy[shared.visibility]
  return (
    <Text variant="small" color="muted">
      {[
        `${data.name} · ${t.writtenBy(author ? nameOf(author) : t.someone)}.`,
        who,
        shared.until && t.sharedUntil(dates.formatDay(new Date(shared.until), now)),
      ].filter(Boolean).join(' ')}
    </Text>
  )
}
