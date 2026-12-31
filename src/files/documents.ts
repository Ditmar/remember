import * as DocumentPicker from 'expo-document-picker'

export interface PickedDocument {
  uri: string
  name: string
  type: string
}

const types: Record<string, string> = {
  pdf: 'application/pdf', m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm',
}

/** Some phones do not say the type of a file, or say one of their own. The API looks at what is inside. */
function typeOf(name: string, said: string | undefined): string | null {
  if (said === 'application/pdf' || said?.startsWith('audio/')) return said
  return types[name.split('.').at(-1)?.toLowerCase() ?? ''] ?? null
}

export const documents = {
  /** PDF and audio, from the files of the phone. `other` if it is something else. Null if the person changed their mind. */
  async choose(): Promise<PickedDocument | 'other' | null> {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'audio/*'], copyToCacheDirectory: true, multiple: false })
    const file = result.canceled ? undefined : result.assets[0]
    if (!file) return null
    const type = typeOf(file.name, file.mimeType)
    return type ? { uri: file.uri, name: file.name, type } : 'other'
  },
}
