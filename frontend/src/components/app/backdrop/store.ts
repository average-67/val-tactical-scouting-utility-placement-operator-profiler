import { create } from 'zustand'

export const useBackdrop = create<{ scene: 'contour' | 'numbers'; toggle: () => void }>((set) => ({
  scene: 'contour',
  toggle: () => set((s) => ({ scene: s.scene === 'contour' ? 'numbers' : 'contour' })),
}))
