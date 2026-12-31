jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)

jest.mock('expo-secure-store', () => {
  const saved = new Map<string, string>()
  return {
    getItemAsync: async (key: string) => saved.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void saved.set(key, value),
    deleteItemAsync: async (key: string) => void saved.delete(key),
  }
})

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))

jest.mock('expo-notifications', () => jest.requireActual<typeof import('./fakePhone')>('./fakePhone').phone.module)

// Without it, the app has no address where the API can reach it.
jest.mock('expo-constants', () => {
  const real = jest.requireActual<typeof import('expo-constants')>('expo-constants')
  const extra = { eas: { projectId: '00000000-0000-4000-8000-000000000000' } }
  return { ...real, __esModule: true, default: Object.create(real.default, { expoConfig: { value: { extra } } }) }
})

// The app looks for the native part by its name, and works without it.
Object.assign(globalThis.expo.modules, {
  ExpoSpeechRecognition: jest.requireActual<typeof import('./fakeSpeech')>('./fakeSpeech').speech.module,
  ExpoContactsNext: jest.requireActual<typeof import('./fakeContacts')>('./fakeContacts').addressBook.module,
})

jest.mock('expo-localization', () => jest.requireActual<typeof import('./fakeLocale')>('./fakeLocale').locale.module)

jest.mock('expo-image-picker', () => jest.requireActual<typeof import('./fakePhotos')>('./fakePhotos').photoLibrary.picker)
jest.mock('expo-document-picker', () => jest.requireActual<typeof import('./fakeDocuments')>('./fakeDocuments').fileLibrary.picker)
jest.mock('expo-image-manipulator', () => jest.requireActual<typeof import('./fakePhotos')>('./fakePhotos').photoLibrary.manipulator)
jest.mock('expo-file-system', () => jest.requireActual<typeof import('./fakePhotos')>('./fakePhotos').photoLibrary.files)
