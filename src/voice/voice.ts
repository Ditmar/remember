import type { Language } from '@/language/language'
import { closest, spokenLocale } from './languages'

/** How long to wait for the phone to finish by itself. */
const PATIENCE = 3000

/** Why it could not listen: `blocked` means that the person did not allow the microphone. */
export type VoiceProblem = 'blocked' | 'silence' | 'offline' | 'language' | 'failed'

/** `refused` is not a problem yet: it cannot do it on the phone, but it may do it with a connection. */
export type Ending = VoiceProblem | 'refused' | null

export interface RecognizerEvents {
  onStart: () => void
  /** Everything heard so far. */
  onText: (text: string) => void
  /** Always the last one. */
  onEnd: (ending: Ending) => void
}

/** What turns voice into text. It can only listen to one thing at a time. */
export interface Recognizer {
  readonly available: boolean
  /** Asks for the microphone, unless it was answered before. */
  allow(): Promise<boolean>
  openSettings(): Promise<void>
  locales(): Promise<{ phone: string[]; offline: string[]; online: string[] }>
  start(options: { locale: string; offline: boolean }, events: RecognizerEvents): void
  /** Ends with what was heard. */
  stop(): void
  /** Ends and forgets. */
  cancel(): void
}

export interface Listener {
  onStart: () => void
  onText: (text: string) => void
  onEnd: (problem: VoiceProblem | null) => void
}

export interface Listening {
  stop(): void
  /** Nothing else is told after this. */
  cancel(): void
}

/** Writes what the person says. The recording is never kept, and never reaches our API. */
export class Voice {
  private current: Listening | null = null
  /** Settled when the recognizer is free again. */
  private busy: Promise<void> = Promise.resolve()

  constructor(
    private readonly recognizer: Recognizer,
    private readonly language: Pick<Language, 'getChoice'>,
  ) {}

  get available(): boolean {
    return this.recognizer.available
  }

  openSettings = (): void => {
    this.recognizer.openSettings().catch(() => {})
  }

  listen(listener: Listener): Listening {
    this.current?.cancel()
    let over = false
    let running = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (problem: VoiceProblem | null) => {
      if (over) return
      over = true
      clearTimeout(timer)
      if (this.current === listening) this.current = null
      listener.onEnd(problem)
    }
    const listening: Listening = {
      stop: () => {
        if (over) return
        if (!running) return finish(null)
        this.recognizer.stop()
        // Some phones never say that they finished.
        timer ??= setTimeout(() => {
          this.recognizer.cancel()
          finish(null)
        }, PATIENCE)
      },
      cancel: () => {
        if (over) return
        over = true
        clearTimeout(timer)
        if (this.current === listening) this.current = null
        if (running) this.recognizer.cancel()
      },
    }
    this.current = listening

    const attempt = (locale: string, offline: boolean) =>
      new Promise<Ending>((resolve) => {
        running = true
        const ended = (ending: Ending) => {
          running = false
          resolve(ending)
        }
        this.busy = new Promise((free) => {
          this.recognizer.start(
            { locale, offline },
            {
              onStart: () => !over && listener.onStart(),
              onText: (text) => !over && listener.onText(text),
              onEnd: (ending) => {
                free()
                ended(ending)
              },
            },
          )
        })
      })

    const run = async () => {
      if (!(await this.recognizer.allow())) return finish('blocked')
      const locales = await this.recognizer.locales()
      const wanted = spokenLocale(this.language.getChoice(), locales.phone)
      await this.free()
      if (over) return
      // On the phone if it can: it works without a connection and nobody else hears it.
      const offline = closest(wanted, locales.offline)
      let ending: Ending = offline ? await attempt(offline, true) : 'refused'
      if (ending === 'refused' && !over) ending = await attempt(closest(wanted, locales.online) ?? wanted, false)
      finish(ending === 'refused' ? 'failed' : ending)
    }
    run().catch(() => finish('failed'))
    return listening
  }

  /** What was cancelled takes a moment to end, and starting before that fails. */
  private async free(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([this.busy, new Promise<void>((resolve) => (timer = setTimeout(resolve, PATIENCE)))])
    clearTimeout(timer)
  }

}

/** Adds what was heard after what was already written. */
export function addHeard(written: string, heard: string): string {
  if (heard === '') return written
  return written === '' || /\s$/.test(written) ? written + heard : `${written} ${heard}`
}
