import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Linking } from 'react-native'
import { readPhoto } from './read'

/** A photo ready to be sent, on the device. */
export interface PickedPhoto {
  uri: string
}

/** The longest side, in pixels. It is enough to see it on a phone, and much less to send. */
const LONGEST = 1600

export const photos = {
  /** `blocked` when the camera is not allowed. Null if the person changed their mind. */
  async take(): Promise<PickedPhoto | 'blocked' | null> {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'blocked'
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false })
    const asset = result.canceled ? undefined : result.assets[0]
    return asset ? prepare(asset) : null
  },

  /** Up to `limit`, in the order they were chosen. The phone does not ask for permission to choose. */
  async choose(limit: number): Promise<PickedPhoto[]> {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      orderedSelection: true,
      quality: 1,
      exif: false,
    })
    // The browser may give more than were asked for: the form tells the person.
    return result.canceled ? [] : Promise.all(result.assets.map(prepare))
  },

  read: readPhoto,

  openSettings: () => Linking.openSettings(),
}

export type Photos = typeof photos

/** Smaller, and always a JPEG: it also leaves out where it was taken, which the photo may carry. */
async function prepare({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<PickedPhoto> {
  const context = ImageManipulator.manipulate(uri)
  if (Math.max(width, height) > LONGEST) context.resize(width >= height ? { width: LONGEST } : { height: LONGEST })
  const image = await context.renderAsync()
  try {
    return { uri: (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri }
  } finally {
    image.release()
    context.release()
  }
}
