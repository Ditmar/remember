/** Every colour of the app. No other file may contain a colour value (ESLint checks it). */
export interface Colors {
  background: string
  surface: string
  text: string
  muted: string
  primary: string
  onPrimary: string
  tint: string
  /** `primary` darkened (or lightened) enough to be read on `tint`. */
  primaryOnTint: string
  dangerOnTint: string
  border: string
  success: string
  successBg: string
  warning: string
  warningBg: string
  danger: string
  dangerBg: string
  disabledBg: string
  onDisabled: string
  focusRing: string
  overlay: string
  /** Laid over a filled control while it is pressed. */
  pressedLayer: string
}

export type ColorName = keyof Colors

export const light: Colors = {
  background: '#F6F5FB',
  surface: '#FFFFFF',
  text: '#39305E',
  muted: '#6B617D',
  primary: '#8945C6',
  onPrimary: '#FFFFFF',
  tint: '#EDE2F8',
  primaryOnTint: '#7A38B5',
  dangerOnTint: '#A8344F',
  border: '#E8E2F0',
  success: '#14745D',
  successBg: '#E6F5EF',
  warning: '#856000',
  warningBg: '#FFF4D9',
  danger: '#B63F59',
  dangerBg: '#FFF0F4',
  disabledBg: '#E8E2F0',
  onDisabled: '#675D79',
  focusRing: '#8945C6',
  overlay: 'rgba(57, 48, 94, 0.4)',
  pressedLayer: 'rgba(57, 48, 94, 0.12)',
}

export const dark: Colors = {
  background: '#17131F',
  surface: '#251E31',
  text: '#F6EFFD',
  muted: '#B9ADC9',
  primary: '#C89DF3',
  onPrimary: '#271336',
  tint: '#3A2A4C',
  primaryOnTint: '#D2ADF7',
  dangerOnTint: '#FFB3C4',
  border: '#453752',
  success: '#82DEC1',
  successBg: '#173F35',
  warning: '#F5CD87',
  warningBg: '#403321',
  danger: '#FFA6BA',
  dangerBg: '#452537',
  disabledBg: '#352B42',
  onDisabled: '#B0A4C0',
  focusRing: '#C89DF3',
  overlay: 'rgba(0, 0, 0, 0.6)',
  pressedLayer: 'rgba(246, 239, 253, 0.12)',
}
