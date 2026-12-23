import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Keyboard } from 'react-native'
import { useServices } from '@/ui/ServicesProvider'
import { addHeard, type Listening, type VoiceProblem } from '@/voice/voice'

interface VoiceOptions {
  /** What is already written. What is heard is added after it. */
  written: string
  onChange: (text: string) => void
  /** The person finished, and this is the whole text. */
  onDone?: (text: string) => void
}

export type VoiceControl = ReturnType<typeof useVoice>

/** Writes in a field by speaking. */
export function useVoice({ written, onChange, onDone }: VoiceOptions) {
  const { voice } = useServices()
  const [state, setState] = useState<'idle' | 'starting' | 'listening'>('idle')
  const [problem, setProblem] = useState<VoiceProblem | null>(null)
  const listening = useRef<Listening | null>(null)
  const latest = useRef({ onChange, onDone })
  useEffect(() => {
    latest.current = { onChange, onDone }
  })

  const cancel = useCallback(() => {
    listening.current?.cancel()
    listening.current = null
    setState('idle')
  }, [])

  // The microphone is never left on in a screen that nobody is looking at.
  useFocusEffect(useCallback(() => cancel, [cancel]))
  useEffect(() => {
    if (state !== 'listening') return
    const subscription = AppState.addEventListener('change', (app) => app === 'background' && cancel())
    return () => subscription.remove()
  }, [state, cancel])

  function start() {
    Keyboard.dismiss()
    setProblem(null)
    setState('starting')
    let text = written
    listening.current = voice.listen({
      onStart: () => setState('listening'),
      onText(heard) {
        text = addHeard(written, heard)
        latest.current.onChange(text)
      },
      onEnd(found) {
        listening.current = null
        setState('idle')
        setProblem(found)
        if (!found && text !== written) latest.current.onDone?.(text)
      },
    })
  }

  return {
    available: voice.available,
    state,
    active: state !== 'idle',
    problem,
    toggle: () => (state === 'idle' ? start() : listening.current?.stop()),
    /** Call it when the person writes or leaves: what was heard stays. */
    cancel() {
      if (state !== 'idle') cancel()
      setProblem(null)
    },
  }
}
