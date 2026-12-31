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
  background: '#F2F7FF',
  surface: '#FFFFFF',
  text: '#10294F',
  muted: '#475F7F',
  primary: '#125BC3',
  onPrimary: '#FFFFFF',
  tint: '#E1EDFF',
  primaryOnTint: '#0B4FBA',
  dangerOnTint: '#A8344F',
  border: '#D5E4F7',
  success: '#14745D',
  successBg: '#E6F5EF',
  warning: '#856000',
  warningBg: '#FFF4D9',
  danger: '#B63F59',
  dangerBg: '#FFF0F4',
  disabledBg: '#DEE9F7',
  onDisabled: '#445A75',
  focusRing: '#125BC3',
  overlay: 'rgba(16, 41, 79, 0.4)',
  pressedLayer: 'rgba(16, 41, 79, 0.12)',
}

export const dark: Colors = {
  background: '#0C1728',
  surface: '#152640',
  text: '#EAF3FF',
  muted: '#ADC3DF',
  primary: '#8EBBFF',
  onPrimary: '#0B254A',
  tint: '#1C375C',
  primaryOnTint: '#B8D6FF',
  dangerOnTint: '#FFB3C4',
  border: '#304C71',
  success: '#82DEC1',
  successBg: '#173F35',
  warning: '#F5CD87',
  warningBg: '#403321',
  danger: '#FFA6BA',
  dangerBg: '#452537',
  disabledBg: '#253A56',
  onDisabled: '#9BB0CC',
  focusRing: '#8EBBFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
  pressedLayer: 'rgba(234, 243, 255, 0.12)',
}

/** The mark of Recuerda. It is the same in both themes. */
export const brand = { background: '#123267', body: '#A8D4FF', ear: '#5B9CEC', eye: '#F7D38F' } as const
