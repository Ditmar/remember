import { type Href, useRouter } from 'expo-router'

/** Goes back, or to a sensible place when the app was opened right on this screen. */
export function useGoBack(otherwise: Href = '/'): () => void {
  const router = useRouter()
  return () => (router.canGoBack() ? router.back() : router.replace(otherwise))
}
