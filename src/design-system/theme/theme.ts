import { type Colors, dark, elevation, light, radii, sizes, spacing, typography } from '../tokens'

export type Scheme = 'light' | 'dark'

export interface Theme {
  scheme: Scheme
  colors: Colors
  spacing: typeof spacing
  radii: typeof radii
  sizes: typeof sizes
  elevation: typeof elevation
  typography: typeof typography
}

const shared = { spacing, radii, sizes, elevation, typography }

export const themes: Record<Scheme, Theme> = {
  light: { scheme: 'light', colors: light, ...shared },
  dark: { scheme: 'dark', colors: dark, ...shared },
}
