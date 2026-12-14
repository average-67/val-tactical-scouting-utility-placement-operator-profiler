import { useSyncExternalStore } from 'react'

export const YOURS = 'Which team are you?'

/** Stored instead of a slug when the coach's own team is not in the data. */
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

/** Remembers the coach's own team on this device (a slug, or NOT_IN_DATA; '' forgets it); every reader updates at once. */
export function rememberMyTeam(slug: string) {
  kept = slug || undefined
  try {
    if (slug) localStorage.setItem(MINE, slug)
    else localStorage.removeItem(MINE)
  } catch {
    // storage off: the URL still carries the choice
  }
  listeners.forEach((l) => l())
}

export function useMyTeam() {
  return useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), readMine, () => undefined)
}
