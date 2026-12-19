import { rangeKey, splitWindow, windowLabel } from '@/lib/nav/window'
import { type Choice, Control, type Field, FilterChip, type PanelProps } from './filter-panel'
import { Options } from './select'
import { WindowKind } from '@/api/generated'

const lastN = (v: string) => Number(v.slice(5))
const isLast = (v?: string) => !!v?.startsWith('last-')
const partsOf = (v: string) => (isLast(v) ? { scope: WindowKind.all } : splitWindow(v))

function lastChoices(p: PanelProps): Choice[] {
  const one = p.unit.replace(/s$/, '')
  return [
    ...p.windows
      .filter((w) => w.kind === WindowKind.last)
      .map((w) => ({
        ...w,
        count: undefined,
        label: windowLabel(w.value),
        off: w.off ?? p.lastOff,
      })),
    ...Object.keys(p.hidden ?? {})
      .filter((v) => v.startsWith('last-'))
      .map((v) => ({
        value: v,
        label: windowLabel(v),
        off:
          p.lastOff ??
          `Not offered: it differs from a longer window by one ${one}, which would reveal that ${one}'s numbers`,
      })),
  ].sort((a, b) => lastN(a.value) - lastN(b.value))
}

function windowParts(p: PanelProps) {
  const served = new Map(
    p.windows.flatMap((w) => [
      [w.value, w] as const,
      ...(w.also ?? []).map((a) => [a, w] as const),
    ]),
  )
  const cur = partsOf(p.window)
  const all = p.windows.find((w) => w.kind === WindowKind.all)
  const patches = (p.patches ?? []).filter(
    (x) => cur.scope === WindowKind.all || !x.scopes || x.scopes.includes(cur.scope),
  )
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const why = (key: string) =>
    p.hidden?.[key] !== undefined
      ? `Not shown: ${p.hidden[key]} ${p.unit}, too close to another count to keep a single ${p.unit.replace(/s$/, '')} private`
      : `No range here: too few ${p.unit}, or too long`
  const go = (scope: string, from?: string, to?: string) =>
    p.onWindow(
      from && to
        ? rangeKey(scope, from, to)
        : scope === WindowKind.all
          ? (all?.value ?? WindowKind.all)
          : scope,
    )
  const scopeField = (
    kind: typeof WindowKind.season | typeof WindowKind.event,
    label: string,
  ): Field => ({
    key: `window-${kind}`,
    label,
    any: 'Any',
    choices: p.windows.filter((w) => w.kind === kind),
    values: p.windows.some((w) => w.kind === kind && w.value === cur.scope) ? [cur.scope] : [],
    onChange: (v) => {
      const scope = v[0] ?? WindowKind.all
      const keep = cur.from && cur.to && served.has(rangeKey(scope, cur.from, cur.to))
      go(scope, keep ? cur.from : undefined, keep ? cur.to : undefined)
    },
  })
  const firstTo = (from: string) =>
    patches.slice(at(from)).find((x) => served.has(rangeKey(cur.scope, from, x.value)))?.value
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
        cur.to && at(cur.to) >= at(start) && served.has(rangeKey(cur.scope, start, cur.to))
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
          const c = served.get(key)?.count ?? p.hidden?.[key]
          return {
            ...x,
            note: c === undefined ? undefined : `${c} ${p.unit}`,
            off: served.has(key) ? undefined : why(key),
          }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  return {
    served,
    cur,
    all,
    go,
    season: scopeField(WindowKind.season, 'Season'),
    event: scopeField(WindowKind.event, 'Event'),
    from,
    to,
    last: lastChoices(p),
    patches,
  }
}

type PatchControlsProps = { w: ReturnType<typeof windowParts> }

function PatchControls({ w }: PatchControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <Control f={w.from} />
      {w.cur.from && <Control f={w.to} />}
    </div>
  )
}

const patchText = (from?: string, to?: string) =>
  from && to ? (from === to ? from : `${from}–${to}`) : 'Any'

export function windowFields(p: PanelProps): Field[] {
  const w = windowParts(p)
  const recent: Field = {
    key: 'window-recent',
    label: 'Recent',
    any: 'Any',
    choices: w.last,
    values: isLast(p.window) ? [p.window] : [],
    onChange: (v) => p.onWindow(v[0] ?? p.defaultWindow ?? w.all?.value ?? WindowKind.all),
  }
  return [w.event, recent].filter((f) => f.choices.length > 0)
}

type WindowChipsProps = { p: PanelProps }

export function WindowChips({ p }: WindowChipsProps) {
  const w = windowParts(p)
  const fallback = p.defaultWindow ?? w.all?.value ?? WindowKind.all
  const base = partsOf(fallback)
  const lastNow = isLast(p.window)
  const scopeOf = (f: Field) => f.choices.find((c) => c.value === f.values[0])
  const season = scopeOf(w.season)
  const baseSeason = w.season.choices.some((c) => c.value === base.scope) ? base.scope : undefined
  const resetScope = (f: Field, to?: string) => () => f.onChange(to ? [to] : [])
  const resetPatch = () =>
    base.from && base.to && w.served.has(rangeKey(w.cur.scope, base.from, base.to))
      ? w.go(w.cur.scope, base.from, base.to)
      : base.from
        ? p.onWindow(fallback)
        : w.from.onChange([])
  const chips = [
    {
      key: 'season',
      label: 'Season',
      text: season?.value ?? 'Any',
      changed: season?.value !== baseSeason,
      reset: resetScope(w.season, baseSeason),
      body: <Options f={w.season} done={() => {}} />,
      shown: w.season.choices.length > 0,
    },
    {
      key: 'patch',
      label: 'Patch',
      text: patchText(w.cur.from, w.cur.to),
      changed: !lastNow && patchText(w.cur.from, w.cur.to) !== patchText(base.from, base.to),
      reset: resetPatch,
      body: <PatchControls w={w} />,
      shown: w.patches.length > 0,
      wide: true,
    },
  ]
  return chips
    .filter((c) => c.shown)
    .map((c) => (
      <FilterChip
        key={c.key}
        label={c.label.toLowerCase()}
        text={`${c.label}: ${c.text}`}
        idle={c.text === 'Any' && !c.changed}
        wide={c.wide}
        remove={c.changed ? c.reset : undefined}
        removeLabel={`Reset ${c.label.toLowerCase()}`}
      >
        {c.body}
      </FilterChip>
    ))
}
