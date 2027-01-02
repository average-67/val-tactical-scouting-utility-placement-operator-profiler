import { readStored, writeStored } from '@/lib/app/kept/storage'
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useTheme } from '@/lib/app/theme'
import { create } from 'zustand'

const KEY = 'report-sheet-theme'

export const SheetTheme = { light: 'light', dark: 'dark' } as const
export type SheetTheme = (typeof SheetTheme)[keyof typeof SheetTheme]

const picked = readStored(KEY)

type SheetLook = {
  picked?: SheetTheme
  set: (t: SheetTheme) => void
}

export const useSheetTheme = create<SheetLook>((set) => ({
  picked: Object.values(SheetTheme).find((t) => JSON.stringify(t) === picked),
  set: (picked) => {
    writeStored(KEY, JSON.stringify(picked))
    set({ picked })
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
        flushSync(changed)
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
