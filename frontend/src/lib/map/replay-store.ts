import { create } from 'zustand'

export const SPEEDS = ['1', '2', '4'] as const

type ReplayStore = {
  speed: (typeof SPEEDS)[number]
  resume: boolean
  off: readonly string[]
  setSpeed: (speed: ReplayStore['speed']) => void
  setResume: (resume: boolean) => void
  toggle: (layer: string) => void
}

export const useReplayStore = create<ReplayStore>((set) => ({
  speed: '1',
  resume: false,
  off: ['paths', 'all-kills'],
  setSpeed: (speed) => set({ speed }),
  setResume: (resume) => set({ resume }),
  toggle: (layer) =>
    set(({ off }) => ({
      off: off.includes(layer) ? off.filter((l) => l !== layer) : [...off, layer],
    })),
}))
