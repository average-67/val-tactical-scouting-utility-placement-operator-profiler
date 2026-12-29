import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { readStored, writeStored } from '@/lib/app/storage'

/** What goes along from page to page: the next opponent, and nothing else. */
type Carry = { vs?: string }

const safeSession = {
  getItem: (k: string) => readStored(k, true) ?? null,
  setItem: (k: string, v: string) => void writeStored(k, v, true),
  removeItem: (k: string) => void writeStored(k, null, true),
}

export const useCarry = create<Carry>()(
  persist((): Carry => ({}), { name: 'carry', storage: createJSONStorage(() => safeSession) }),
)

export const carryOpponent = (vs?: string) => useCarry.setState({ vs })

const SCOUTED = 'team'

export const getSavedTeam = () => readStored(SCOUTED) ?? null

export function saveTeam(team: string) {
  writeStored(SCOUTED, team)
}

export const NOT_IN_DATA = 'none'
const MINE = 'my-team'
let kept: string | undefined
const listeners = new Set<() => void>()
const readMine = () => {
  const saved = readStored(MINE)
  return saved === undefined ? kept : (saved ?? undefined)
}

export function rememberMyTeam(slug: string) {
  kept = slug
  carryOpponent(slug && slug !== NOT_IN_DATA ? slug : undefined)
  writeStored(MINE, slug)
  listeners.forEach((l) => l())
}

export function useMyTeam() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    readMine,
    () => undefined,
  )
}
