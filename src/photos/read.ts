import { File } from 'expo-file-system'

export async function readPhoto(uri: string): Promise<Uint8Array> {
  return new Uint8Array(await new File(uri).arrayBuffer())
}
