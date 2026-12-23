type Handler = (event?: unknown) => void

/** The part of a phone that turns voice into text, in place of the native half of `expo-speech-recognition`. */
class FakeSpeech {
  granted = true
  offline: string[] = []
  online: string[] = ['en-US', 'es-ES', 'es-419']
  /** Fails without a connection to anything, or because the language is not on the phone. */
  refuses: { offline?: string; online?: string } = {}
  started: { lang: string; requiresOnDeviceRecognition: boolean }[] = []
  listening = false
  private handlers = new Map<string, Set<Handler>>()

  reset(): void {
    Object.assign(this, { granted: true, offline: [], refuses: {}, started: [], listening: false })
    this.handlers.clear()
  }

  hear(transcript: string, isFinal = false): void {
    this.emit('result', { isFinal, results: [{ transcript, confidence: 1, segments: [] }] })
  }

  end(error?: string): void {
    this.listening = false
    if (error) this.emit('error', { error, message: '' })
    this.emit('end')
  }

  private emit(name: string, event?: unknown): void {
    for (const handler of [...(this.handlers.get(name) ?? [])]) handler(event)
  }

  readonly module = {
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => this.offline.length > 0,
    requestPermissionsAsync: async () => ({ granted: this.granted }),
    getSupportedLocales: async () => ({ locales: this.online, installedLocales: this.offline }),
    addListener: (name: string, handler: Handler) => {
      const handlers = this.handlers.get(name) ?? new Set()
      this.handlers.set(name, handlers.add(handler))
      return { remove: () => handlers.delete(handler) }
    },
    start: (options: { lang: string; requiresOnDeviceRecognition: boolean }) => {
      this.started.push(options)
      const error = options.requiresOnDeviceRecognition ? this.refuses.offline : this.refuses.online
      if (error) return this.end(error)
      this.listening = true
      this.emit('start')
    },
    stop: () => this.end(),
    abort: () => this.end('aborted'),
  }
}

export const speech = new FakeSpeech()
