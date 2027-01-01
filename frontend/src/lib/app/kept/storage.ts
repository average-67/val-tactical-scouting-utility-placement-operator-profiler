import { createJSONStorage } from 'zustand/middleware'

const area = (session: boolean) => (session ? sessionStorage : localStorage)

export function readStored(key: string, session = false) {
  try {
    return area(session).getItem(key)
  } catch {
    return undefined
  }
}

export function writeStored(key: string, value: string | null, session = false) {
  try {
    if (value === null) area(session).removeItem(key)
    else area(session).setItem(key, value)
    return true
  } catch {
    return false
  }
}

export const thisVisit = createJSONStorage<never>(() => ({
  getItem: (k) => readStored(k, true) ?? null,
  setItem: (k, v) => void writeStored(k, v, true),
  removeItem: (k) => void writeStored(k, null, true),
}))
