import type { Http } from './http'
import { number, record, string } from './parse'

export interface User {
  id: string
  email: string
}

export interface Credentials {
  accessToken: string
  refreshToken: string
  user: User
}

export interface CodeSent {
  codeId: string
  /** Seconds to wait before asking for another one. */
  resendIn: number
}

export class AccountApi {
  constructor(private readonly http: Http) {}

  requestCode(email: string): Promise<CodeSent> {
    return this.http({
      method: 'POST',
      path: '/auth/codes',
      body: { email },
      parse: (body) => {
        const { codeId, resendIn } = record(body)
        return { codeId: string(codeId), resendIn: number(resendIn) }
      },
    })
  }

  signIn(codeId: string, code: string): Promise<Credentials> {
    return this.http({ method: 'POST', path: '/auth/sessions', body: { codeId, code }, parse: credentials })
  }

  /** Only works while the `emailVerification` flag is off. If not, it fails with `code_required`. */
  signInWithoutCode(email: string): Promise<Credentials> {
    return this.http({ method: 'POST', path: '/auth/sessions/without-code', body: { email }, parse: credentials })
  }

  refresh(refreshToken: string): Promise<Credentials> {
    return this.http({ method: 'POST', path: '/auth/sessions/refresh', body: { refreshToken }, parse: credentials })
  }

  signOut(token: string): Promise<void> {
    return this.http({ method: 'DELETE', path: '/auth/sessions/current', token, parse: () => undefined })
  }
}

export function credentials(value: unknown): Credentials {
  const data = record(value)
  const user = record(data.user)
  return {
    accessToken: string(data.accessToken),
    refreshToken: string(data.refreshToken),
    user: { id: string(user.id), email: string(user.email) },
  }
}
