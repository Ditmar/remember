/** The camera, the gallery and the files of a phone, for the tests. */
const state = {
  cameraAllowed: true,
  /** What the camera takes. Null: the person closes it. */
  taken: null as string | null,
  /** What the person chooses in the gallery, even beyond the limit. */
  chosen: [] as string[],
  /** Files the phone cleared. */
  cleared: new Set<string>(),
  limits: [] as number[],
  resized: [] as unknown[],
}

const asset = (uri: string) => ({ uri, width: 4032, height: 3024, type: 'image' })
const saved = (uri: string) => `${uri}.small.jpg`

export const photoLibrary = {
  state,
  saved,
  reset() {
    Object.assign(state, { cameraAllowed: true, taken: null, chosen: [], cleared: new Set(), limits: [], resized: [] })
  },
  picker: {
    requestCameraPermissionsAsync: async () => ({ granted: state.cameraAllowed }),
    launchCameraAsync: async () =>
      state.taken ? { canceled: false, assets: [asset(state.taken)] } : { canceled: true, assets: null },
    launchImageLibraryAsync: async ({ selectionLimit }: { selectionLimit: number }) => {
      state.limits.push(selectionLimit)
      return state.chosen.length > 0 ? { canceled: false, assets: state.chosen.map(asset) } : { canceled: true, assets: null }
    },
  },
  manipulator: {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      manipulate(uri: string) {
        const context = {
          resize(size: unknown) {
            state.resized.push(size)
            return context
          },
          renderAsync: async () => ({
            saveAsync: async () => ({ uri: saved(uri) }),
            release() {},
          }),
          release() {},
        }
        return context
      },
    },
  },
  files: {
    File: class {
      constructor(private readonly uri: string) {}
      async arrayBuffer() {
        if (state.cleared.has(this.uri)) throw new Error('Missing')
        return new TextEncoder().encode(this.uri).buffer
      }
    },
  },
}
