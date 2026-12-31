/** The file picker of a phone, for the tests. */
interface File {
  uri: string
  name: string
  mimeType?: string
}

const state = { chosen: null as File | null }

export const fileLibrary = {
  state,
  reset() {
    state.chosen = null
  },
  picker: {
    getDocumentAsync: async () => (state.chosen ? { canceled: false, assets: [state.chosen] } : { canceled: true, assets: null }),
  },
}
