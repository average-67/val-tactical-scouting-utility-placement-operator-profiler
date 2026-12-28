import type { Share } from '@/api/generated'

/** One step of a past series: what was taken, and our names for it from earlier series only. */
export type Turn = { id: string; taken: string[]; list: string[] }

/** One name each, yours against the first of ours, over the steps called so far. */
export function scoreOf(turns: Turn[], calls: string[]): { you: Share; us: Share } {
  const done = turns.slice(0, calls.length)
  const share = (nameAt: (t: Turn, i: number) => string) => ({
    count: done.filter((t, i) => t.taken.includes(nameAt(t, i))).length,
    total: done.length,
  })
  return { you: share((_, i) => calls[i]), us: share((t) => t.list[0]) }
}
