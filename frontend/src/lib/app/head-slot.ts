import { create } from 'zustand'

type HeadSlot = { slot: HTMLElement | null; set: (slot: HTMLElement | null) => void }

/** The place in the page head where the page puts its answer. */
export const useHeadSlot = create<HeadSlot>((set) => ({ slot: null, set: (slot) => set({ slot }) }))
