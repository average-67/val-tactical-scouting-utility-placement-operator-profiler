import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type CarryKey = 'map' | 'vs'
type Carry = {
  map?: string
  vs?: string
  pageMap?: string // the map a page that needs one shows when none is chosen
  set: (key: CarryKey, value?: string) => void
}

// The map and the opponent go with the coach from page to page; they last for the visit.
export const useCarry = create<Carry>()(
  persist((set) => ({ set: (key, value) => set({ [key]: value }) }), {
    name: 'carry',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ map, vs }) => ({ map, vs }),
  }),
)
