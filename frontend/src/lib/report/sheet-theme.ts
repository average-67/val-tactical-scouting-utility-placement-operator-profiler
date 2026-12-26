import { readStored, writeStored } from '@/lib/app/storage'
import { create } from 'zustand'

const KEY = 'report-sheet-theme'

export const SheetTheme = { light: 'light', dark: 'dark' } as const
export type SheetTheme = (typeof SheetTheme)[keyof typeof SheetTheme]

export const useSheetTheme = create<{ theme: SheetTheme; set: (t: SheetTheme) => void }>((set) => ({
  theme: readStored(KEY) === JSON.stringify(SheetTheme.dark) ? SheetTheme.dark : SheetTheme.light,
  set: (theme) => {
    writeStored(KEY, JSON.stringify(theme))
    set({ theme })
  },
}))
