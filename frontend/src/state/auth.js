import { atom } from 'jotai'




// undefined = checking session
// null = signed out
// object = authenticated user

export const userAtom = atom(undefined)
export const adminAtom = atom(undefined)
export const flashAtom = atom(null)
