import type { TextStyle } from 'react-native'

/** One family per weight: native platforms pick the font by its family name. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const

const style = (fontSize: number, fontFamily: string, ratio = 1.45) =>
  ({ fontSize, fontFamily, lineHeight: Math.round(fontSize * ratio) }) satisfies TextStyle

export const typography = {
  /** Only on the welcome screen and for the day at the start. */
  display: style(40, fonts.semibold, 1.3),
  title: style(28, fonts.semibold, 1.3),
  dialogTitle: style(22, fonts.semibold),
  section: style(20, fonts.semibold, 1.3),
  screenTitle: style(18, fonts.semibold),
  body: style(16, fonts.regular),
  bodyMedium: style(16, fonts.medium),
  bodyStrong: style(16, fonts.semibold),
  label: style(14, fonts.medium),
  labelStrong: style(14, fonts.semibold),
  small: style(14, fonts.regular),
  auxiliary: style(12, fonts.regular),
  auxiliaryMedium: style(12, fonts.medium),
  auxiliaryStrong: style(12, fonts.semibold),
} as const

export type TextVariant = keyof typeof typography
