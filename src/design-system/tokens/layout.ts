export const spacing = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32, 48: 48 } as const

export const radii = {
  /** Small labels, such as "Best match". */
  badge: 8,
  /** Square buttons and chips. */
  control: 12,
  /** Notes, the memories at the start and the mark of the app. */
  note: 14,
  /** Photos, rows and notices. */
  row: 16,
  field: 18,
  card: 20,
  /** Dialogs and the best search result. */
  navigation: 24,
  full: 999,
} as const

export const sizes = {
  /** Smallest side of anything that can be pressed. */
  touch: 48,
  button: 52,
  icon: 24,
  iconSmall: 18,
  /** Space between the content and the edge of the screen. */
  gutter: 18,
} as const

export const elevation = {
  subtle: { boxShadow: '0px 6px 20px rgba(61, 36, 92, 0.055)' },
} as const
