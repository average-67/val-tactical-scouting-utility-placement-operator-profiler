import { readStored, writeStored } from '@/lib/app/storage'
import { create } from 'zustand'

const KEY = 'report-sheet-theme'

export const SheetTheme = { light: 'light', dark: 'dark' } as const
export type SheetTheme = (typeof SheetTheme)[keyof typeof SheetTheme]

/** The colour of the marks and bars: the app's own, or one that stays readable (4.5 to 1) on both papers. */
export const ACCENTS = [
  { id: 'app', label: "The app's colour" },
  { id: 'blue', label: 'Blue', light: '#1d4ed8', dark: '#8ab4ff' },
  { id: 'green', label: 'Green', light: '#15803d', dark: '#5fd38a' },
  { id: 'orange', label: 'Orange', light: '#b45309', dark: '#f5b04c' },
  { id: 'violet', label: 'Violet', light: '#6d28d9', dark: '#c4a5ff' },
  { id: 'ink', label: 'Grey', light: '#334155', dark: '#cbd5e1' },
] as const
export type Accent = (typeof ACCENTS)[number]

const ACCENT_KEY = 'report-sheet-accent'
const stored = readStored(ACCENT_KEY)

type SheetLook = {
  theme: SheetTheme
  accent: Accent
  set: (t: SheetTheme) => void
  setAccent: (a: Accent) => void
}

export const useSheetTheme = create<SheetLook>((set) => ({
  theme: readStored(KEY) === JSON.stringify(SheetTheme.dark) ? SheetTheme.dark : SheetTheme.light,
  accent: ACCENTS.find((a) => JSON.stringify(a.id) === stored) ?? ACCENTS[0],
  set: (theme) => {
    writeStored(KEY, JSON.stringify(theme))
    set({ theme })
  },
  setAccent: (accent) => {
    writeStored(ACCENT_KEY, JSON.stringify(accent.id))
    set({ accent })
  },
}))
