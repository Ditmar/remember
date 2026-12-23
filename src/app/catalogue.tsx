import type { ComponentType } from 'react'

/** Only for development: the published app does not include the catalogue. */
const Catalogue: ComponentType = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/catalogue/Catalogue').Catalogue
  : () => null

export default Catalogue
