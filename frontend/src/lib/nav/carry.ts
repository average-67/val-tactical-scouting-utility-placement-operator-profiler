import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type CarryKey = 'map' | 'vs'
type Carry = {
  map?: string
  vs?: string
  pageMap?: string // the map a page that needs one shows when none is chosen
  set: (key: CarryKey, value?: string) => void
}

// blocked storage (private mode, policies): the choice lasts for this page load
const attempt = <T>(run: () => T, fallback: T) => {
  try {
    return run()
  } catch {
    return fallback
  }
}
const safeSession = {
  getItem: (k: string) => attempt(() => sessionStorage.getItem(k), null),
  setItem: (k: string, v: string) => attempt(() => sessionStorage.setItem(k, v), undefined),
  removeItem: (k: string) => attempt(() => sessionStorage.removeItem(k), undefined),
}

// The map and the opponent go with the coach from page to page; they last for the visit.
export const useCarry = create<Carry>()(
  persist((set) => ({ set: (key, value) => set({ [key]: value }) }), {
    name: 'carry',
    storage: createJSONStorage(() => safeSession),
    partialize: ({ map, vs }) => ({ map, vs }),
  }),
)
