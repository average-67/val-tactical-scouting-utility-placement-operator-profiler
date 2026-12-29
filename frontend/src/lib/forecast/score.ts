import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Share } from '@/api/generated'
import { thisVisit } from '@/lib/app/storage'

/** One step of a past series: what was taken, and our names for it from earlier series only. */
export type Turn = { id: string; taken: string[]; list: string[] }

/** Your name for a step, and whether you and our first name were right. */
export type Called = { name: string; you: boolean; us: boolean }

/** Over fewer calls than this a lead is luck, so no winner is named. */
export const ENOUGH = 20

const right = (t: Turn, name?: string) => !!name && t.taken.includes(name)

export const calledOf = (t: Turn, name: string): Called => ({
  name,
  you: right(t, name),
  us: right(t, t.list[0]),
})

type Calls = Record<string, Called>
type Tally = {
  /** by `team|series|step` */
  calls: Calls
  add: (id: string, call: Called) => void
  /** forget every call whose id starts with this */
  drop: (start: string) => void
}

/** Every call since the app was opened, so a score grows from series to series. */
export const useTally = create<Tally>()(
  persist(
    (set) => ({
      calls: {},
      add: (id, call) => set((s) => ({ calls: { ...s.calls, [id]: call } })),
      drop: (start) =>
        set((s) => ({
          calls: Object.fromEntries(
            Object.entries(s.calls).filter(([id]) => !id.startsWith(start)),
          ),
        })),
    }),
    { name: 'calls', storage: thisVisit },
  ),
)

/** You and us over the calls whose id starts with `start`. */
export function scoreOf(calls: Calls, start: string): { you: Share; us: Share } {
  const made = Object.entries(calls).flatMap(([id, c]) => (id.startsWith(start) ? [c] : []))
  const share = (who: 'you' | 'us') => ({
    count: made.filter((c) => c[who]).length,
    total: made.length,
  })
  return { you: share('you'), us: share('us') }
}
