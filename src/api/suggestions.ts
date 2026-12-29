import { MAX_ITEM_TEXT, MAX_ITEMS } from '@/domain/checklist'
import type { Suggestion } from '@/domain/suggestions'
import { isRecord } from './parse'

/** The intents that can come with something to do. Any other one is the same as none. */
const intents: readonly unknown[] = ['CREATE_CONTACT', 'CREATE_CHECKLIST']

/** How to read the data of each type of action. To add a type, write it here and in `domain/suggestions.ts`. */
const readers: { [Type in Suggestion['type']]: (id: string, data: Record<string, unknown>) => Suggestion | null } = {
  CREATE_CONTACT(id, data) {
    const name = written(data.name)
    const phone = written(data.phoneE164) ?? written(data.phone)
    return name && phone ? { id, type: 'CREATE_CONTACT', name, phone } : null
  },
  /** All of it or nothing: a list with something missing would look complete. */
  CREATE_CHECKLIST(id, data) {
    if (!Array.isArray(data.items) || data.items.length === 0 || data.items.length > MAX_ITEMS) return null
    const items = data.items.flatMap((item: unknown) => {
      const [itemId, text] = isRecord(item) ? [written(item.id), written(item.text)] : []
      return itemId && text && text.length <= MAX_ITEM_TEXT ? [{ id: itemId, text }] : []
    })
    const isWhole = items.length === data.items.length && new Set(items.map((item) => item.id)).size === items.length
    return isWhole ? { id, type: 'CREATE_CHECKLIST', items } : null
  },
}

/**
 * What the API suggests in its answer to a new memory. Unlike the rest of the
 * answer, it never fails: the memory is already saved, so whatever this
 * version does not understand is left out.
 */
export function suggestionsIn(body: unknown): Suggestion[] {
  const suggestions = isRecord(body) ? body.suggestions : undefined
  if (!isRecord(suggestions) || !intents.includes(suggestions.intent) || !Array.isArray(suggestions.actions)) return []
  return suggestions.actions.flatMap((action: unknown) => {
    if (!isRecord(action) || !isRecord(action.data)) return []
    const id = written(action.id)
    const suggestion = id && isKnown(action.type) ? readers[action.type](id, action.data) : null
    return suggestion ? [suggestion] : []
  })
}

const isKnown = (type: unknown): type is Suggestion['type'] => typeof type === 'string' && Object.hasOwn(readers, type)

const written = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null)
