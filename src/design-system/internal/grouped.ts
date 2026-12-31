import { createContext, use } from 'react'

/** Inside a `RowGroup`, which draws the card: the rows have none of their own. */
export const Grouped = createContext(false)

export const useGrouped = (): boolean => use(Grouped)
