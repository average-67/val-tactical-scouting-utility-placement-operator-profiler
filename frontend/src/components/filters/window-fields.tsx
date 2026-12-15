import { rangeKey, splitWindow } from '@/lib/nav/window'
import { type Choice, Control, type Field, type PanelProps, Pick, Reasons } from './filter-panel'

const lastN = (v: string) => Number(v.slice(5))

function lastChoices(p: PanelProps): Choice[] {
  const one = p.unit.replace(/s$/, '')
  return [
    ...p.windows
      .filter((w) => w.kind === 'last')
      .map((w) => {
        const dropped = lastN(w.value) - (w.count ?? lastN(w.value))
        return {
          ...w,
          count: dropped > 0 ? undefined : w.count,
          label: dropped > 0 ? `Last ${lastN(w.value)}, ${w.count} kept` : `Last ${lastN(w.value)}`,
          note: dropped > 0 ? undefined : `${w.count} ${p.unit}`,
          hint:
            dropped > 0
              ? `${dropped} ${dropped === 1 ? `${one} was the only one` : `${p.unit} were the only ones`} of their event and ${dropped === 1 ? 'is' : 'are'} never shown alone`
              : undefined,
          off: w.off ?? p.lastOff,
        }
      }),
    ...Object.keys(p.hidden ?? {})
      .filter((v) => v.startsWith('last-'))
      .map((v) => ({
        value: v,
        label: `Last ${lastN(v)}`,
        off:
          p.lastOff ??
          `Not offered: it differs from a longer window by one ${one}, which would reveal that ${one}'s numbers`,
      })),
  ].sort((a, b) => lastN(a.value) - lastN(b.value))
}

export function QuickWindows({ p }: { p: PanelProps }) {
  const all = p.windows.find((w) => w.kind === 'all')
  const last = lastChoices(p).filter((c) => lastN(c.value) >= 10 || c.off)
  if (!all && last.length === 0) return null
  return (
    <li className="shrink-0">
      <div role="group" aria-label="Recent games" className="relative flex items-center gap-1">
        {all && (
          <Pick
            c={{ value: all.value, label: 'All games' }}
            on={p.window === all.value || !!all.also?.includes(p.window)}
            onPick={() => p.onWindow(all.value)}
          />
        )}
        {last.map((w) => (
          <Pick
            key={w.value}
            c={w}
            on={p.window === w.value}
            describedBy="flt-quick-why"
            onPick={() => p.onWindow(w.value)}
          />
        ))}
        <span id="flt-quick-why" className="sr-only">
          {[...new Set(last.flatMap((c) => c.off ?? []))].join('. ')}
        </span>
      </div>
    </li>
  )
}

export function WindowFields({ p }: { p: PanelProps }) {
  const served = new Map(
    p.windows.flatMap((w) => [
      [w.value, w] as const,
      ...(w.also ?? []).map((a) => [a, w] as const),
    ]),
  )
  const cur = splitWindow(p.window)
  const all = p.windows.find((w) => w.kind === 'all')
  const patches = (p.patches ?? []).filter(
    (x) => cur.scope === 'all' || !x.scopes || x.scopes.includes(cur.scope),
  )
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const why = (key: string) =>
    p.hidden?.[key] !== undefined
      ? `Not shown: ${p.hidden[key]} ${p.unit}, too close to another count to keep a single ${p.unit.replace(/s$/, '')} private`
      : `No range here: too few ${p.unit}, or too long`
  const go = (scope: string, from?: string, to?: string) =>
    p.onWindow(
      from && to ? rangeKey(scope, from, to) : scope === 'all' ? (all?.value ?? 'all') : scope,
    )
  const scopeField = (kind: 'season' | 'event', label: string): Field => ({
    key: `window-${kind}`,
    label,
    any: 'Any',
    choices: p.windows.filter((w) => w.kind === kind),
    values: p.windows.some((w) => w.kind === kind && w.value === cur.scope) ? [cur.scope] : [],
    onChange: (v) => {
      const scope = v[0] ?? 'all'
      const keep = cur.from && cur.to && served.has(rangeKey(scope, cur.from, cur.to))
      go(scope, keep ? cur.from : undefined, keep ? cur.to : undefined)
    },
  })
  const pick = (from?: string, to?: string) =>
    from && to && served.has(rangeKey(cur.scope, from, to))
      ? undefined
      : from && to
        ? why(rangeKey(cur.scope, from, to))
        : undefined
  const firstTo = (from: string) =>
    patches.slice(at(from)).find((x) => served.has(rangeKey(cur.scope, from, x.value)))?.value
  const fromField: Field = {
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
      const from = v[0]
      if (!from) return go(cur.scope)
      const to =
        cur.to && at(cur.to) >= at(from) && served.has(rangeKey(cur.scope, from, cur.to))
          ? cur.to
          : firstTo(from)
      go(cur.scope, from, to)
    },
  }
  const toField: Field = {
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
            off: pick(cur.from, x.value),
          }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  const last = lastChoices(p)
  const fields = [scopeField('season', 'Season'), scopeField('event', 'Event')].filter(
    (f) => f.choices.length > 0,
  )
  const isDefault = p.window === p.defaultWindow
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
        {all && (
          <Pick
            c={{ value: all.value, label: 'All games', note: `${all.count} ${p.unit}` }}
            on={p.window === all.value}
            onPick={() => p.onWindow(all.value)}
          />
        )}
      </div>
      {patches.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <Control f={fromField} />
          {cur.from && <Control f={toField} />}
          {p.defaultWindow && !isDefault && (
            <button
              type="button"
              onClick={() => p.onWindow(p.defaultWindow!)}
              className="text-label text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Back to the default patch
            </button>
          )}
          {isDefault && (
            <span className="text-caption text-faint">
              Default: the latest patch with enough {p.unit}
            </span>
          )}
        </div>
      )}
      {last.length > 0 && (
        <div role="group" aria-label="Recent games" className="flex flex-wrap items-center gap-1">
          <span className="min-w-16 text-label text-muted-foreground">Recent</span>
          {last.map((w) => (
            <Pick
              key={w.value}
              c={w}
              on={p.window === w.value}
              describedBy="flt-recent-why"
              onPick={() => p.onWindow(w.value)}
            />
          ))}
          <Reasons id="flt-recent-why" choices={last} />
        </div>
      )}
    </div>
  )
}
