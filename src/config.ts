import Constants from 'expo-constants'
import { Platform } from 'react-native'

/** The port of the API in development. */
const PORT = 3333

interface Surroundings {
  /** EXPO_PUBLIC_API_URL */
  configured: string | undefined
  development: boolean
  /** The computer that serves the app: "192.168.1.20:8081". Only in development. */
  servedBy: string | undefined
}

/**
 * Where the API is. While developing it is on the computer that serves the app,
 * so a phone finds it too. A published app must say it, and with HTTPS.
 */
export function findApiUrl({ configured, development, servedBy }: Surroundings): string {
  const url = configured?.trim().replace(/\/+$/, '')
  if (url) {
    if (!/^https?:\/\/[^/]/.test(url)) throw new Error('EXPO_PUBLIC_API_URL must start with https://')
    if (!development && !url.startsWith('https://') && !/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(url)) {
      throw new Error('EXPO_PUBLIC_API_URL must use https:// in a published app.')
    }
    return url
  }
  if (!development) throw new Error('Set EXPO_PUBLIC_API_URL before building the app.')
  const host = servedBy?.replace(/:\d+$/, '') || 'localhost'
  return `http://${host}:${PORT}`
}

export function apiUrl(): string {
  return findApiUrl({
    // Written in full: Expo replaces it when it builds the app.
    configured: process.env.EXPO_PUBLIC_API_URL,
    development: __DEV__,
    servedBy: Platform.OS === 'web' ? globalThis.location?.host : Constants.expoConfig?.hostUri,
  })
}
