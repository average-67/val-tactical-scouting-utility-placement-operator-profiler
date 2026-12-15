import { create } from 'zustand'

export type TeamAsk = {
  title: string
  hint?: string
  current?: string
  exclude?: string
  off?: (slug: string) => string | undefined
  onPick: (slug: string) => void
}

export const useTeamAsk = create<{
  asked?: TeamAsk
  open: boolean
  ask: (asked: TeamAsk) => void
  close: () => void
}>((set) => ({
  open: false,
  ask: (asked) => set({ asked, open: true }),
  close: () => set({ open: false }),
}))
