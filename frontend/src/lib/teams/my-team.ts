import { useSyncExternalStore } from 'react'
import { useCarry } from '@/lib/nav/carry'

export const NOT_IN_DATA = 'none'
const MINE = 'my-team'
let kept: string | undefined
const listeners = new Set<() => void>()
const readMine = () => {
  try {
    return localStorage.getItem(MINE) || undefined
  } catch {
    return kept
  }
}

// the one way to set the opponent: kept for later visits and carried from page to page
export function rememberMyTeam(slug: string) {
  kept = slug || undefined
  useCarry.getState().set('vs', slug && slug !== NOT_IN_DATA ? slug : undefined)
  try {
    if (slug) localStorage.setItem(MINE, slug)
    else localStorage.removeItem(MINE)
  } catch {}
  listeners.forEach((l) => l())
}

export function useMyTeam() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    readMine,
    () => undefined,
  )
}
