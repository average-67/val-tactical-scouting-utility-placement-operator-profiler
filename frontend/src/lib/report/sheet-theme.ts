import { readStored, writeStored } from '@/lib/app/kept/storage'
import { useSyncExternalStore } from 'react'
import { useTheme } from '@/lib/app/theme'
import { create } from 'zustand'

const KEY = 'report-sheet-theme'

export const SheetTheme = { light: 'light', dark: 'dark' } as const
export type SheetTheme = (typeof SheetTheme)[keyof typeof SheetTheme]

export const ACCENTS = [
  { id: 'app', label: "The app's colour" },
  { id: 'blue', label: 'Blue', light: '#1d4ed8', dark: '#8ab4ff' },
  { id: 'green', label: 'Green', light: '#15803d', dark: '#5fd38a' },
  { id: 'orange', label: 'Orange', light: '#b45309', dark: '#f5b04c' },
  { id: 'violet', label: 'Violet', light: '#6d28d9', dark: '#c4a5ff' },
  { id: 'ink', label: 'Grey', light: '#334155', dark: '#cbd5e1' },
] as const
type Accent = (typeof ACCENTS)[number]

const ACCENT_KEY = 'report-sheet-accent'
const stored = readStored(ACCENT_KEY)

const picked = readStored(KEY)

type SheetLook = {
  picked?: SheetTheme
  accent: Accent
  set: (t: SheetTheme) => void
  setAccent: (a: Accent) => void
}

export const useSheetTheme = create<SheetLook>((set) => ({
  picked: Object.values(SheetTheme).find((t) => JSON.stringify(t) === picked),
  accent: ACCENTS.find((a) => JSON.stringify(a.id) === stored) ?? ACCENTS[0],
  set: (picked) => {
    writeStored(KEY, JSON.stringify(picked))
    set({ picked })
  },
  setAccent: (accent) => {
    writeStored(ACCENT_KEY, JSON.stringify(accent.id))
    set({ accent })
  },
}))

let printing = false
const onPrint = (changed: () => void) => {
  const stop = new AbortController()
  for (const [event, now] of [
    ['beforeprint', true],
    ['afterprint', false],
  ] as const)
    addEventListener(
      event,
      () => {
        printing = now
        changed()
      },
      stop,
    )
  return () => stop.abort()
}

export function usePaper(): SheetTheme {
  const picked = useSheetTheme((s) => s.picked)
  const app = useTheme((s) => s.theme)
  const onPaper = useSyncExternalStore(onPrint, () => printing)
  return picked ?? (onPaper ? SheetTheme.light : app)
}
