/**
 * Every failure of the API, already sorted. `code` is the one of the API, or:
 * - `offline`: there was no answer.
 * - `timeout`: the answer took too long, so it may have been done or not.
 * - `unexpected`: the answer makes no sense.
 */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** 0 without an answer. */
    readonly status = 0,
    readonly fields: Readonly<Record<string, string>> = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Trying again later may work. */
export function isTemporary(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500)
}

export function hasCode(error: unknown, ...codes: string[]): error is ApiError {
  return error instanceof ApiError && codes.includes(error.code)
}

export interface ErrorWords {
  other: string
  offline: string
  timeout: string
  tooMany: string
  server: string
  forbidden: string
  off: string
  notVerified: string
  /** What the API said about what was sent. It writes in English. */
  rejected: (message: string) => string
}

/** What to tell people, and what they can do about it. */
export function explain(error: unknown, words: ErrorWords): string {
  if (!(error instanceof ApiError)) return words.other
  if (error.code === 'offline') return words.offline
  if (error.code === 'timeout') return words.timeout
  if (error.code === 'too_many_requests') return words.tooMany
  if (error.code === 'unexpected' || error.status >= 500) return words.server
  if (error.code === 'forbidden') return words.forbidden
  if (error.code === 'feature_off') return words.off
  if (error.code === 'email_not_verified') return words.notVerified
  return words.rejected(Object.values(error.fields)[0] ?? error.message)
}
