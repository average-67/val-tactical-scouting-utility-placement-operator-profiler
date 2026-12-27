import { rangeKey, splitWindow, WindowKind } from '@/lib/nav/window'
import type { Field, PanelProps } from './filter-panel'
import { namesOf } from './filter-split'
import { unions } from './window-union'

export function windowParts(p: PanelProps) {
  const served = new Set(p.windows.map((w) => w.value))
  const cur = splitWindow(p.window)
  const all = p.windows.find((w) => w.kind === WindowKind.all)
  const patches = p.patches ?? []
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const ranges = p.ranges && new Set(p.ranges)
  const serves = (key: string) => {
    const r = splitWindow(key)
    return (
      served.has(key) ||
      (ranges ? ranges.has(key) : !!r.from && at(r.from) >= 0 && at(r.from) <= at(r.to))
    )
  }
  const go = (scope: string, from?: string, to?: string) =>
    p.onWindow(
      from && to ? rangeKey(scope, from, to) : scope === 'all' ? (all?.value ?? 'all') : scope,
    )
  const scopeField = (kind: 'season' | 'event', label: string): Field => {
    const own = p.windows.filter((w) => w.kind === kind)
    const { cover, inside } = unions(p, own)
    const values = own.some((w) => w.value === cur.scope)
      ? [cur.scope]
      : cur.scope === 'all'
        ? inside(cur.from, cur.to)
        : []
    return {
      key: `window-${kind}`,
      label,
      any: 'Any',
      multi: true,
      segmented: kind === WindowKind.season,
      choices: own.map((w) =>
        values.length === 0 || values.includes(w.value) || cover([...values, w.value])
          ? w
          : { ...w, note: w.count === undefined ? 'on its own' : `${w.count}, on its own` },
      ),
      values,
      onChange: (next) => {
        if (next.length === 0) return values.length > 1 ? go('all') : go('all', ...kept('all'))
        const together = next.length > 1 ? cover(next) : undefined
        if (together) return p.onWindow(together)
        const scope = next.find((v) => !values.includes(v)) ?? next[0]
        go(scope, ...kept(scope))
      },
    }
  }
  function kept(scope: string): [string?, string?] {
    return cur.scope !== 'all' && cur.from && cur.to && serves(rangeKey(scope, cur.from, cur.to))
      ? [cur.from, cur.to]
      : []
  }
  const firstTo = (from: string) =>
    patches.slice(at(from)).find((x) => serves(rangeKey(cur.scope, from, x.value)))?.value
  const from: Field = {
    key: 'window-from',
    label: 'Patches from',
    any: 'Any',
    choices: patches.map((x) => ({
      ...x,
      note: x.count === undefined ? undefined : `${x.count} ${p.unit}`,
      off: firstTo(x.value) ? undefined : `No served range starts at ${x.label} here`,
    })),
    values: cur.from ? [cur.from] : [],
    onChange: (v) => {
      const start = v[0]
      if (!start) return go(cur.scope)
      const end =
        cur.to && at(cur.to) >= at(start) && serves(rangeKey(cur.scope, start, cur.to))
          ? cur.to
          : firstTo(start)
      go(cur.scope, start, end)
    },
  }
  const to: Field = {
    key: 'window-to',
    label: 'to',
    any: 'Any',
    choices: cur.from
      ? patches.slice(at(cur.from)).map((x) => {
          const key = rangeKey(cur.scope, cur.from!, x.value)
          return { ...x, note: undefined, off: serves(key) ? undefined : 'Not a patch range' }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  return {
    served,
    serves,
    cur,
    all,
    go,
    season: scopeField('season', 'Season'),
    event: scopeField('event', 'Event'),
    from,
    to,
    patches,
  }
}

// the chosen season, events and patches, in words
export function windowNames(p: PanelProps) {
  const { season, event, cur } = windowParts(p)
  const { from, to } = cur
  const patches = from && to ? [`Patch ${from === to ? from : `${from}–${to}`}`] : []
  // several seasons are stored as the patches that hold them
  if (cur.scope === 'all' && season.values.length > 0) return namesOf(season)
  return [...(cur.scope === 'all' ? [] : [season, event].flatMap(namesOf)), ...patches]
}
