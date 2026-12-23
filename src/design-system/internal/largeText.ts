import { useWindowDimensions } from 'react-native'

/** The text size the person chose in the device is much larger than usual. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= 1.5
}

/** More lines when the text is larger, so that about the same words can be read. */
export function useLines(lines: number): number {
  return Math.ceil(lines * Math.max(1, useWindowDimensions().fontScale))
}
