import { ApiError } from '@/domain/errors'
import { isRecord } from './parse'

export interface RequestOptions<T> {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: unknown
  /** Sent as it is, in place of `body`. */
  file?: { data: Uint8Array | Blob; type: string }
  /** For what takes longer than usual, such as sending a photo. */
  timeout?: number
  token?: string
  /** Of whoever asked, to cancel it. */
  signal?: AbortSignal | undefined
  /** Of the session, so that no answer arrives after it ends. */
  until?: AbortSignal
  /** Checks the answer and gives it its type. */
  parse: (body: unknown) => T
}

export type Http = <T>(options: RequestOptions<T>) => Promise<T>

interface HttpConfig {
  baseUrl: string
  timeout?: number
}

/**
 * The only place that talks to the network. It never writes to the log, since
 * requests carry tokens and people's words.
 */
export function createHttp({ baseUrl, timeout = 20_000 }: HttpConfig): Http {
  return async function request({ method, path, body, file, token, signal, until, parse, ...options }) {
    const cancelled = () => signal?.aborted === true || until?.aborted === true
    if (cancelled()) throw new Error('Cancelled')
    const controller = new AbortController()
    let timedOut = false
    const cancel = () => controller.abort()
    const timer = setTimeout(() => {
      timedOut = true
      cancel()
    }, options.timeout ?? timeout)
    signal?.addEventListener('abort', cancel)
    until?.addEventListener('abort', cancel)

    let response: Response
    let text: string
    try {
      response = await fetch(`${baseUrl}/v1${path}`, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
          ...(file && { 'Content-Type': file.type }),
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
        ...(file && { body: file.data as BodyInit }),
      })
      text = await response.text()
    } catch (error) {
      // Whoever cancelled does not expect an explanation.
      if (cancelled()) throw error
      if (timedOut) throw new ApiError('timeout', 'The answer took too long.')
      throw new ApiError('offline', 'There was no answer.')
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
      until?.removeEventListener('abort', cancel)
    }

    const content = readJson(text)
    if (!response.ok) throw toError(response.status, content)
    try {
      return parse(content)
    } catch {
      throw new ApiError('unexpected', 'The answer could not be understood.', response.status)
    }
  }
}

function readJson(text: string): unknown {
  try {
    return text === '' ? undefined : JSON.parse(text)
  } catch {
    return undefined
  }
}

/** The API answers { error: { code, message, fields? } }. A proxy in between may not. */
function toError(status: number, content: unknown): ApiError {
  const error = isRecord(content) ? content.error : undefined
  if (!isRecord(error) || typeof error.code !== 'string' || typeof error.message !== 'string') {
    return new ApiError('unexpected', 'Something went wrong. Try again.', status)
  }
  const fields = Object.entries(isRecord(error.fields) ? error.fields : {})
  return new ApiError(
    error.code,
    error.message,
    status,
    Object.fromEntries(fields.filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
  )
}
