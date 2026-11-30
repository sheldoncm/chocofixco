import { atomWithStorage, createJSONStorage } from 'jotai/utils'

// LEARNING NOTE: Shared state with session persistence.
// Only non-sensitive product preferences are stored.
export const orderDraftAtom = atomWithStorage(
  'chocofixco-order-draft',
  null,
  createJSONStorage(() => sessionStorage),
  { getOnInit: true }
)

export function resumeOrderPath() {
  const path = sessionStorage.getItem('chocofixco-return-path')
  sessionStorage.removeItem('chocofixco-return-path')

  return path && /^\/order\/[1-9]\d*$/.test(path)
    ? path
    : '/account'
}
