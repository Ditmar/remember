import { useState } from 'react'
import { ApiError, explain } from '@/domain/errors'
import { useTexts } from '@/ui/ServicesProvider'
import { useOnScreen } from '@/ui/useOnScreen'

/** Something that is asked for with a button: whether it is being done, and what went wrong. */
export function useAction() {
  const { errors } = useTexts()
  const onScreen = useOnScreen()
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string>()
  /** `say`: what to tell people for some errors, instead of the usual. */
  async function run(action: () => Promise<void>, say: Record<string, string> = {}): Promise<boolean> {
    setWorking(true)
    setProblem(undefined)
    try {
      await action()
      return true
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (onScreen.current) setProblem(say[error.code] ?? explain(error, errors))
      return false
    } finally {
      setWorking(false)
    }
  }
  return { run, working, problem, clear: () => setProblem(undefined) }
}
