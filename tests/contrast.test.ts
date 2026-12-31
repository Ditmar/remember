import { type ColorName, dark, light } from '@/design-system/tokens'

/** Relative luminance and contrast as WCAG 2 defines them. */
function luminance([r, g, b]: number[]): number {
  const [x = 0, y = 0, z = 0] = [r, g, b].map((channel = 0) => {
    const c = channel / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * x + 0.7152 * y + 0.0722 * z
}
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function contrast(a: number[], b: number[]): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}
/** The colour seen when `rgba(...)` is laid over another one. */
function over(rgba: string, below: number[]): number[] {
  const [r = 0, g = 0, b = 0, alpha = 1] = rgba.match(/[\d.]+/g)!.map(Number)
  return [r, g, b].map((channel, i) => channel * alpha + (below[i] ?? 0) * (1 - alpha))
}

const text: [ColorName, ColorName][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'tint'],
  ['text', 'successBg'],
  ['text', 'warningBg'],
  ['text', 'dangerBg'],
  ['muted', 'background'],
  ['muted', 'surface'],
  ['primary', 'background'],
  ['primary', 'surface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'danger'],
  ['onPrimary', 'primaryOnTint'],
  ['primaryOnTint', 'surface'],
  ['primaryOnTint', 'background'],
  ['primaryOnTint', 'tint'],
  ['dangerOnTint', 'tint'],
  ['dangerOnTint', 'dangerBg'],
  ['muted', 'tint'],
  ['success', 'successBg'],
  ['success', 'surface'],
  ['warning', 'warningBg'],
  ['warning', 'surface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['danger', 'dangerBg'],
  ['onDisabled', 'disabledBg'],
  ['onDisabled', 'background'],
]
// Edges and marks that tell what a control is, or in which state.
const marks: [ColorName, ColorName][] = [
  ['muted', 'surface'],
  ['muted', 'background'],
  ['muted', 'border'],
  ['focusRing', 'background'],
  ['focusRing', 'surface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['danger', 'dangerBg'],
  ['warning', 'surface'],
  ['warning', 'warningBg'],
  ['primary', 'tint'],
]

describe.each([
  ['light', light],
  ['dark', dark],
])('%s colours', (_, colors) => {
  it.each(text)('%s can be read on %s', (front, back) => {
    expect(contrast(channels(colors[front]), channels(colors[back]))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(marks)('%s can be seen on %s', (front, back) => {
    expect(contrast(channels(colors[front]), channels(colors[back]))).toBeGreaterThanOrEqual(3)
  })

  it.each([
    ['onPrimary', 'primary'],
    ['onPrimary', 'danger'],
    ['text', 'tint'],
  ] as const)('%s can still be read on %s while pressed', (front, back) => {
    const pressed = over(colors.pressedLayer, channels(colors[back]))
    expect(contrast(channels(colors[front]), pressed)).toBeGreaterThanOrEqual(4.5)
  })
})
