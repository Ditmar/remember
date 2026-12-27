/** In the browser the photo is a `blob:` or `data:` address. */
export async function readPhoto(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri)
  if (!response.ok) throw new Error('The photo is not there')
  return new Uint8Array(await response.arrayBuffer())
}
