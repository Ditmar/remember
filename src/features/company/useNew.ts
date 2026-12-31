import * as Crypto from 'expo-crypto'
import { useRef } from 'react'
import { isTemporary } from '@/domain/errors'

/**
 * Saves something new so that trying again never makes two. If it was changed
 * after a try whose answer got lost, what is kept is the last thing written.
 */
export function useNew<Content, Saved>(
  create: (id: string, content: Content) => Promise<Saved>,
  change: (id: string, content: Content, saved: Saved) => Promise<Saved>,
): (content: Content) => Promise<Saved> {
  const tried = useRef<{ id: string; content: string } | null>(null)
  return async (content) => {
    const written = JSON.stringify(content)
    const { id, content: first } = (tried.current ??= { id: Crypto.randomUUID(), content: written })
    try {
      const saved = await create(id, content)
      const result = first === written ? saved : await change(id, content, saved)
      tried.current = null
      return result
    } catch (error) {
      // It was refused, so it is not there.
      if (!isTemporary(error)) tried.current = null
      throw error
    }
  }
}
