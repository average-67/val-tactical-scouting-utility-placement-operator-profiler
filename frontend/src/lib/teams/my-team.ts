import { useSyncExternalStore } from 'react'
import { readStored, writeStored } from '@/lib/app/storage'
import { useCarry } from '@/lib/nav/carry'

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
  useCarry.getState().set('vs', slug && slug !== NOT_IN_DATA ? slug : undefined)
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
