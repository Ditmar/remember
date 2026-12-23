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

/** What to tell people, and what they can do about it. */
export function explain(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Try again.'
  if (error.code === 'offline') return 'Check your connection and try again.'
  if (error.code === 'timeout') return 'It is taking too long. Check your connection and try again.'
  if (error.code === 'too_many_requests') return 'Too many tries. Wait a moment and try again.'
  if (error.code === 'unexpected' || error.status >= 500) return 'Something went wrong on our side. Try again in a moment.'
  return Object.values(error.fields)[0] ?? error.message
}
