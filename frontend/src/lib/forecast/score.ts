import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Share } from '@/api/generated'
import { thisVisit } from '@/lib/app/kept/storage'

export type Turn = { id: string; taken: string[]; list: string[]; group?: string }

export type Called = {
  name: string
  you: boolean
  us: boolean
  turn: Pick<Turn, 'taken' | 'group'> & { first: string }
}

export const ENOUGH = 20

const right = (t: Turn, name?: string) => !!name && t.taken.includes(name)

export const calledOf = (t: Turn, name: string): Called => ({
  name,
  you: right(t, name),
  us: right(t, t.list[0]),
  turn: { taken: t.taken, group: t.group, first: t.list[0] },
})

type Calls = Record<string, Called>
type Tally = {
  calls: Calls
  add: (id: string, call: Called) => void
  drop: (start: string) => void
}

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

const seriesOf = (id: string) => id.split('|', 2).join('|')

const inAnyOrder = (group: Called[], nameOf: (c: Called) => string) => {
  const names = new Set(group.map(nameOf))
  return new Set(group.flatMap((c) => c.turn.taken).filter((x) => names.has(x))).size
}

type Score = { you: Share; us: Share }

export function scoreOf(calls: Calls, start: string): Score & { any?: Score } {
  const made = Object.entries(calls).flatMap(([id, c]) => (id.startsWith(start) ? [c] : []))
  const share = (who: 'you' | 'us') => ({
    count: made.filter((c) => c[who]).length,
    total: made.length,
  })
  const groups = new Map<string, Called[]>()
  for (const [id, c] of Object.entries(calls)) {
    if (!id.startsWith(start)) continue
    const key = c.turn.group === undefined ? id : `${seriesOf(id)} ${c.turn.group}`
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  const all = [...groups.values()]
  const loose = (nameOf: (c: Called) => string) => ({
    count: all.reduce((n, g) => n + inAnyOrder(g, nameOf), 0),
    total: made.length,
  })
  return {
    you: share('you'),
    us: share('us'),
    any: all.some((g) => g.length > 1)
      ? { you: loose((c) => c.name), us: loose((c) => c.turn.first) }
      : undefined,
  }
}
