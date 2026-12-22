import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { readStored, writeStored } from '@/lib/app/storage'

export type CarryKey = 'map' | 'vs'
type Carry = {
  map?: string
  vs?: string
  set: (key: CarryKey, value?: string) => void
}

const safeSession = {
  getItem: (k: string) => readStored(k, true) ?? null,
  setItem: (k: string, v: string) => void writeStored(k, v, true),
  removeItem: (k: string) => void writeStored(k, null, true),
}

export const useCarry = create<Carry>()(
  persist((set) => ({ set: (key, value) => set({ [key]: value }) }), {
    name: 'carry',
    storage: createJSONStorage(() => safeSession),
    partialize: ({ map, vs }) => ({ map, vs }),
  }),
)
