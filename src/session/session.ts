import type { AccountApi, Credentials, User } from '@/api/account'
import type { Http } from '@/api/http'
import type { SendAsUser } from '@/api/memories'
import { credentials } from '@/api/account'
import { hasCode } from '@/domain/errors'
import type { Storage } from '@/storage/storage'

const KEY = 'recuerda.session.v1'

export interface PendingCode {
  codeId: string
  /** When another code can be asked for, in milliseconds. */
  resendAt: number
}

export type SessionState =
  | { status: 'loading' }
  | {
      status: 'signedOut'
      email: string
      /** The session ended by itself, without the person asking for it. */
      expired: boolean
      /** The code that was sent and has not been used. */
      code: PendingCode | null
    }
  | { status: 'signedIn'; user: User }

/** Something that the device keeps for one account. */
export interface KeptData {
  /** Someone has signed in. What belongs to anybody else must go. */
  open(owner: string): Promise<void>
  /** They have signed out, or deleted their account. */
  clear(): Promise<void>
}

interface SessionPorts {
  http: Http
  account: AccountApi
  secrets: Storage
  kept: readonly KeptData[]
}

/** Who is signed in. It keeps the tokens to itself and renews them when needed. */
export class Session {
  private state: SessionState = { status: 'loading' }
  private readonly listeners = new Set<() => void>()
  private credentials: Credentials | null = null
  private renewing: Promise<Credentials> | null = null
  /** Cancels everything that is on its way when the session ends. */
  private life = new AbortController()

  constructor(private readonly ports: SessionPorts) {}

  getState = (): SessionState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Continues the session that was open, if there was one. */
  async start(): Promise<void> {
    try {
      const saved = await this.ports.secrets.get(KEY)
      if (saved) return await this.open(credentials(JSON.parse(saved)), false)
    } catch {
      // Unreadable: it is the same as having none.
    }
    this.setState(signedOut())
  }

  async requestCode(email: string): Promise<void> {
    const { codeId, resendIn } = await this.ports.account.requestCode(email)
    const expired = this.state.status === 'signedOut' && this.state.expired
    this.setState(signedOut({ email, expired, code: { codeId, resendAt: Date.now() + resendIn * 1000 } }))
  }

  async signIn(code: string): Promise<void> {
    if (this.state.status !== 'signedOut' || !this.state.code) return
    await this.open(await this.ports.account.signIn(this.state.code.codeId, code), true)
  }

  /** Returns false if this email needs a code: the API has the last word, whatever the flag says. */
  async signInWithoutCode(email: string): Promise<boolean> {
    try {
      await this.open(await this.ports.account.signInWithoutCode(email), true)
      return true
    } catch (error) {
      if (hasCode(error, 'code_required')) return false
      throw error
    }
  }

  /** Always works, even without a connection. The server is told as soon as possible. */
  async signOut(): Promise<void> {
    const last = this.credentials
    await this.end(signedOut(), true)
    if (last) void this.closeOnServer(last)
  }

  async deleteAccount(): Promise<void> {
    await this.send({ method: 'DELETE', path: '/me', parse: () => undefined })
    await this.end(signedOut(), true)
  }

  /** Sends a request with the token. If it has run out, renews it and tries once more. */
  send: SendAsUser = async (request) => {
    const used = this.credentials
    const { signal: until } = this.life
    if (!used) throw new Error('Nobody is signed in.')
    const attempt = async ({ accessToken: token }: Credentials) => {
      const answer = await this.ports.http({ ...request, token, until })
      if (until.aborted) throw new Error('The session has ended.')
      return answer
    }
    try {
      return await attempt(used)
    } catch (error) {
      if (!hasCode(error, 'unauthenticated')) throw error
    }
    const renewed = await this.renew(used)
    try {
      return await attempt(renewed)
    } catch (error) {
      if (hasCode(error, 'unauthenticated') && !until.aborted) await this.expire()
      throw error
    }
  }

  /** Several requests can find out at once that the token ran out. Only one renews it. */
  private renew(used: Credentials): Promise<Credentials> {
    if (this.credentials && this.credentials !== used) return Promise.resolve(this.credentials)
    this.renewing ??= this.askForNewTokens(used).finally(() => {
      this.renewing = null
    })
    return this.renewing
  }

  private async askForNewTokens(used: Credentials): Promise<Credentials> {
    const { signal: until } = this.life
    let renewed: Credentials
    try {
      renewed = await this.ports.account.refresh(used.refreshToken)
    } catch (error) {
      // Without a connection the session is still good: only the API can end it.
      if (hasCode(error, 'unauthenticated') && !until.aborted) await this.expire()
      throw error
    }
    if (until.aborted) throw new Error('The session has ended.')
    await this.keep(renewed)
    return renewed
  }

  private async open(credentials: Credentials, isNew: boolean): Promise<void> {
    if (isNew) await this.keep(credentials)
    else this.credentials = credentials
    await Promise.all(this.ports.kept.map((data) => data.open(credentials.user.id)))
    this.life = new AbortController()
    this.setState({ status: 'signedIn', user: credentials.user })
  }

  private async keep(credentials: Credentials): Promise<void> {
    this.credentials = credentials
    try {
      await this.ports.secrets.set(KEY, JSON.stringify(credentials))
    } catch {
      // The session lasts until the app is closed.
    }
  }

  private expire(): Promise<void> {
    return this.end(signedOut({ email: this.credentials?.user.email ?? '', expired: true }), false)
  }

  private async end(next: SessionState, forgetKept: boolean): Promise<void> {
    this.life.abort()
    this.credentials = null
    this.setState(next)
    const kept = forgetKept ? this.ports.kept : []
    await Promise.allSettled([this.ports.secrets.remove(KEY), ...kept.map((data) => data.clear())])
  }

  private async closeOnServer(last: Credentials): Promise<void> {
    const { account } = this.ports
    try {
      await account.signOut(last.accessToken)
    } catch (error) {
      if (!hasCode(error, 'unauthenticated')) return
      const renewed = await account.refresh(last.refreshToken).catch(() => null)
      if (renewed) await account.signOut(renewed.accessToken).catch(() => {})
    }
  }

  private setState(state: SessionState): void {
    this.state = state
    for (const listener of this.listeners) listener()
  }
}

function signedOut(known: Partial<Extract<SessionState, { status: 'signedOut' }>> = {}): SessionState {
  return { status: 'signedOut', email: '', expired: false, code: null, ...known }
}
