import { requireOptionalNativeModule } from 'expo'
import { getLocales } from 'expo-localization'
import type { ExpoSpeechRecognitionErrorCode, ExpoSpeechRecognitionModule } from 'expo-speech-recognition'
import { Linking, Platform } from 'react-native'
import type { Ending, Recognizer } from './voice'

/**
 * Null in Expo Go, which does not have this part: there the app works without
 * voice. Importing the library itself would stop the whole app.
 */
const native = requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>('ExpoSpeechRecognition')

export const recognizer: Recognizer = {
  available: native?.isRecognitionAvailable() ?? false,

  allow: async () => (await native!.requestPermissionsAsync()).granted,

  openSettings: () => Linking.openSettings(),

  async locales() {
    const phone = getLocales().map(({ languageTag }) => languageTag)
    const found = await native!.getSupportedLocales({}).catch(() => ({ locales: [], installedLocales: [] }))
    return {
      phone,
      offline: native!.supportsOnDeviceRecognition() ? found.installedLocales : [],
      // Android only lists the ones for using without a connection.
      online: Platform.OS === 'ios' ? found.locales : [],
    }
  },

  start({ locale, offline }, { onStart, onText, onEnd }) {
    let ending: Ending = null
    /** Android can give the text in several finished parts. */
    let finished = ''
    let text = ''
    const subscriptions = [
      native!.addListener('start', onStart),
      native!.addListener('result', ({ results, isFinal }) => {
        const heard = results[0]?.transcript.trim() ?? ''
        // iOS can finish with an empty result: what was heard before still counts.
        if (heard === '') return
        text = finished === '' ? heard : `${finished} ${heard}`
        if (isFinal) finished = text
        onText(text)
      }),
      native!.addListener('error', ({ error }) => {
        ending = endingOf(error, { offline, heard: text !== '' })
      }),
      native!.addListener('end', () => {
        for (const subscription of subscriptions) subscription.remove()
        onEnd(ending)
      }),
    ]
    native!.start({
      lang: locale,
      interimResults: true,
      maxAlternatives: 1,
      // It stops by itself when the person does.
      continuous: false,
      requiresOnDeviceRecognition: offline,
      addsPunctuation: offline || Platform.OS === 'ios',
      iosTaskHint: 'dictation',
    })
  },

  stop: () => native!.stop(),
  cancel: () => native!.abort(),
}

function endingOf(error: ExpoSpeechRecognitionErrorCode, { offline, heard }: { offline: boolean; heard: boolean }): Ending {
  // Whatever happens after hearing something, the text is there and can be corrected.
  if (heard || error === 'aborted') return null
  switch (error) {
    case 'no-speech':
    case 'speech-timeout':
      return 'silence'
    case 'interrupted':
      return null
    case 'network':
      return 'offline'
    case 'not-allowed':
    case 'language-not-supported':
    case 'service-not-allowed':
      // The permission was already given, so what is missing is the language.
      return offline ? 'refused' : 'language'
    default:
      return 'failed'
  }
}
