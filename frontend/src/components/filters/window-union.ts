import { rangeKey, splitWindow } from '@/lib/nav/window'
import type { Choice, PanelProps } from './filter-panel'

type Served = Pick<PanelProps, 'patches' | 'ranges'>
type Span = [number, number]

/**
 * Answers are counted ahead of time per window, so several events or seasons are one choice only where a served patch
 * range holds exactly their games: neighbours in time. `cover` names that range; `inside` reads it back.
 */
export function unions({ patches = [], ranges = [] }: Served, choices: Choice[]) {
  const at = (v?: string) => patches.findIndex((p) => p.value === v)
  const games = ([a, b]: Span) =>
    patches.slice(a, b + 1).reduce((n, p) => n + (p.count ?? Number.NaN), 0)
  const spans = new Map<string, Span>()
  for (const key of ranges) {
    const { scope, from, to } = splitWindow(key)
    const was = spans.get(scope)
    const [a, b] = [at(from), at(to)]
    if (a < 0 || b < 0) continue
    spans.set(scope, was ? [Math.min(was[0], a), Math.max(was[1], b)] : [a, b])
  }
  const count = (values: string[]) =>
    values.reduce((n, v) => n + (choices.find((c) => c.value === v)?.count ?? Number.NaN), 0)
  const spanOf = (values: string[]): Span | undefined => {
    const all = values.map((v) => spans.get(v))
    if (all.some((s) => !s)) return undefined
    const span: Span = [Math.min(...all.map((s) => s![0])), Math.max(...all.map((s) => s![1]))]
    return games(span) === count(values) ? span : undefined
  }
  return {
    cover(values: string[]): string | undefined {
      const span = spanOf(values)
      if (!span) return undefined
      const [from, to] = span.map((i) => patches[i].value)
      const key = rangeKey('all', from, to)
      return ranges.includes(key) ? key : undefined
    },
    inside(from?: string, to?: string): string[] {
      const [a, b] = [at(from), at(to)]
      if (a < 0 || b < 0) return []
      const within = choices
        .map((c) => c.value)
        .filter((v) => {
          const s = spans.get(v)
          return s && s[0] >= a && s[1] <= b
        })
      const span = within.length > 1 ? spanOf(within) : undefined
      return span && span[0] === a && span[1] === b ? within : []
    },
  }
}
