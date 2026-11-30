import { atom } from 'jotai'

// Customer details are kept in memory, not localStorage.
export const confirmationAtom = atom(null)
