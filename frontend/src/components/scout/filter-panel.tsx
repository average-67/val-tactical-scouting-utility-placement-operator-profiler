import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { createContext, type KeyboardEvent, type ReactNode, useContext, useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** One option. `off` is the reason it cannot be picked now; it is shown, never hidden. */
export type Choice = { value: string; label: string; count?: number; icon?: ReactNode; off?: string }
export type WindowKind = 'meta' | 'season' | 'event' | 'all' | 'range' | 'season_range' | 'event_range' | 'last'
/** `also`: other keys that name exactly the same games, so a season or event with this patch range resolves to this window. */
export type WindowChoice = Choice & { kind: WindowKind; also?: string[] }
/** `page` fields only narrow rows the page already has; the others change the API call. `values` is empty for "any". */
export type Field = {
  key: string
  label: string
  choices: Choice[]
  values: string[]
  onChange: (values: string[]) => void
  any: string
  multi?: boolean
  segmented?: boolean
  page?: boolean
  /** No "any" choice: the page needs one value. */
  required?: boolean
}
export type PanelProps = {
  windows: WindowChoice[]
  window: string
  /** The window used when the URL has none: shown as "default", and not counted as a filter. */
  defaultWindow?: string
  onWindow: (value: string) => void
  /** The team's patches, oldest first, with their games and the season and event keys they fall in: the From and To choices of a patch range. */
  patches?: (Choice & { scopes?: string[] })[]
  /** Windows that exist but are not served (too few games, or one game away from another count), by value, with their games. */
  hidden?: Record<string, number>
  /** A window key in words, for keys that are not in `windows` themselves (aliases). */
  labelOf?: (value: string) => string
  /** Why Last N cannot be picked now (another filter rules it out); unset when it can. */
  lastOff?: string
  fields: Field[]
  /** Games (or maps) behind the page; the unit is "games" or "maps". */
  total?: number
  unit: string
  onClear: () => void
}

const Portal = createContext<HTMLElement | undefined>(undefined)
const count = (c: Choice) => (c.count === undefined ? null : <span className="xn">{c.count}</span>)

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(max-width: 639px)')
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

const chip = (on: boolean, off?: boolean) =>
  cn(
    'inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 rounded-md border px-2.5 py-1 text-label transition-colors focus-visible:outline-2 focus-visible:outline-ring',
    on ? 'border-brand bg-accent-tint font-medium text-foreground' : 'border-border text-muted-foreground hover:border-input hover:text-foreground',
    off && 'cursor-not-allowed opacity-45 hover:border-border hover:text-muted-foreground',
  )

function Pick({ c, on, onPick, role = 'button' }: { c: Choice; on: boolean; onPick: () => void; role?: string }) {
  return (
    <button type="button" role={role} aria-pressed={role === 'button' ? on : undefined} aria-disabled={!!c.off} title={c.off} onClick={() => !c.off && onPick()} className={cn(chip(on, !!c.off), on && 'chip-in')}>
      {c.icon}
      {c.label}
      {count(c)}
    </button>
  )
}

/** Searchable single or multiple choice in a popover; the trigger names what is chosen. */
function Dropdown({ f }: { f: Field }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const container = useContext(Portal)
  const shown = f.choices.filter((c) => c.label.toLowerCase().includes(q.trim().toLowerCase()))
  const names = f.values.map((v) => f.choices.find((c) => c.value === v)?.label ?? v)
  const toggle = (c: Choice) => {
    if (c.off) return
    const has = f.values.includes(c.value)
    if (f.multi) f.onChange(has ? f.values.filter((v) => v !== c.value) : [...f.values, c.value])
    else {
      f.onChange(has && !f.required ? [] : [c.value])
      setOpen(false)
    }
  }
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('input,[role=option]')]
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') items[Math.min(i + 1, items.length - 1)]?.focus()
    else if (e.key === 'ArrowUp') items[Math.max(i - 1, 0)]?.focus()
    else return
    e.preventDefault()
  }
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ('') }}>
      <Popover.Trigger className={cn(chip(f.values.length > 0), 'max-w-[16rem]')} aria-label={`${f.label}: ${names.join(', ') || f.any}`}>
        <span className="truncate">{names.length > 1 ? `${names[0]} +${names.length - 1}` : (names[0] ?? f.any)}</span>
        <ChevronDown className="size-3.5 shrink-0 text-faint" />
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content align="start" sideOffset={6} onKeyDown={move} className="z-50 w-[min(18rem,90vw)] rounded-lg border border-border bg-popover p-2 text-foreground shadow-3">
          <label className="flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1">
            <Search className="size-3.5 text-faint" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && shown.find((c) => !c.off) && toggle(shown.find((c) => !c.off) as Choice)}
              placeholder={`Search ${f.label.toLowerCase()}`}
              aria-label={`Search ${f.label.toLowerCase()}`}
              className="w-full bg-transparent text-label outline-none"
            />
          </label>
          <div role="listbox" aria-multiselectable={f.multi} aria-label={f.label} className="mt-2 max-h-64 overflow-y-auto">
            {!f.required && (
              <button type="button" role="option" aria-selected={f.values.length === 0} onClick={() => {
                  f.onChange([])
                  if (!f.multi) setOpen(false)
                }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                <span className="w-4">{f.values.length === 0 && <Check className="size-3.5" />}</span>
                {f.any}
              </button>
            )}
            {shown.map((c) => (
              <button
                key={c.value}
                type="button"
                role="option"
                aria-selected={f.values.includes(c.value)}
                aria-disabled={!!c.off}
                title={c.off}
                onClick={() => toggle(c)}
                className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring', c.off && 'cursor-not-allowed opacity-45')}
              >
                <span className="w-4 shrink-0">{f.values.includes(c.value) && <Check className="size-3.5 text-brand" />}</span>
                {c.icon}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{c.label}</span>
                  {c.off && <span className="block text-caption text-faint">{c.off}</span>}
                </span>
                {count(c)}
              </button>
            ))}
            {shown.length === 0 && <p className="px-2 py-3 text-label text-faint">Nothing matches "{q}".</p>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Control({ f }: { f: Field }) {
  const id = `flt-${f.key}`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={id} className="min-w-16 text-label text-muted-foreground">
        {f.label}
        {f.page && <span className="ml-1 text-caption text-faint" title="Narrows the rows this page already has">(this page)</span>}
      </span>
      {f.segmented ? (
        <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1">
          {!f.required && <Pick c={{ value: '', label: f.any }} on={f.values.length === 0} onPick={() => f.onChange([])} />}
          {f.choices.map((c) => (
            <Pick key={c.value} c={c} on={f.values.includes(c.value)} onPick={() => f.onChange(f.values.includes(c.value) && !f.required ? [] : [c.value])} />
          ))}
        </div>
      ) : (
        <Dropdown f={f} />
      )}
    </div>
  )
}

/** A window key split into its scope (a season, an event or all games) and its patch range: `2026~patches-16.2-16.4`, `patches-16.17-16.17`, `2026`. */
export function splitWindow(value: string): { scope: string; from?: string; to?: string } {
  const [head, tail] = value.includes('~') ? value.split('~') : value.startsWith('patches-') ? ['all', value] : [value, undefined]
  const m = tail?.match(/^patches-(.+)-(.+)$/)
  return { scope: head, from: m?.[1], to: m?.[2] }
}
const rangeKey = (scope: string, from: string, to: string) => `${scope === 'all' ? '' : `${scope}~`}patches-${from}-${to}`

/**
 * The window as exact fields: Season or Event (the scope), then a patch range From and To inside it. Each field can be combined with the others;
 * a range that is not served (too few games, or one game away from another published count) is greyed with its reason, never hidden.
 */
function Games({ p }: { p: PanelProps }) {
  const served = new Map(p.windows.flatMap((w) => [[w.value, w] as const, ...(w.also ?? []).map((a) => [a, w] as const)]))
  const cur = splitWindow(p.window)
  const all = p.windows.find((w) => w.kind === 'all')
  const patches = (p.patches ?? []).filter((x) => cur.scope === 'all' || !x.scopes || x.scopes.includes(cur.scope))
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const why = (key: string) => (p.hidden?.[key] !== undefined ? `Not shown: ${p.hidden[key]} ${p.unit}, too close to another count to keep single ${p.unit} private` : `No range here: too few ${p.unit}, or too long`)
  const go = (scope: string, from?: string, to?: string) => p.onWindow(from && to ? rangeKey(scope, from, to) : scope === 'all' ? (all?.value ?? 'all') : scope)
  const scopeField = (kind: 'season' | 'event', label: string): Field => ({
    key: `window-${kind}`,
    label,
    any: 'Any',
    choices: p.windows.filter((w) => w.kind === kind),
    values: p.windows.some((w) => w.kind === kind && w.value === cur.scope) ? [cur.scope] : [],
    // keep the patch range when it is served inside the new scope
    onChange: (v) => {
      const scope = v[0] ?? 'all'
      const keep = cur.from && cur.to && served.has(rangeKey(scope, cur.from, cur.to))
      go(scope, keep ? cur.from : undefined, keep ? cur.to : undefined)
    },
  })
  const pick = (from?: string, to?: string) => (from && to && served.has(rangeKey(cur.scope, from, to)) ? undefined : from && to ? why(rangeKey(cur.scope, from, to)) : undefined)
  const firstTo = (from: string) => patches.slice(at(from)).find((x) => served.has(rangeKey(cur.scope, from, x.value)))?.value
  const fromField: Field = {
    key: 'window-from',
    label: 'Patches from',
    any: 'Any',
    choices: patches.map((x) => ({ ...x, off: firstTo(x.value) ? undefined : `No served range starts at ${x.label} here` })),
    values: cur.from ? [cur.from] : [],
    onChange: (v) => {
      const from = v[0]
      if (!from) return go(cur.scope)
      const to = cur.to && at(cur.to) >= at(from) && served.has(rangeKey(cur.scope, from, cur.to)) ? cur.to : firstTo(from)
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
          return { ...x, count: served.get(key)?.count ?? p.hidden?.[key], off: pick(cur.from, x.value) }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  const n = (v: string) => Number(v.slice(5))
  const last: Choice[] = [
    ...p.windows.filter((w) => w.kind === 'last').map((w) => ({ ...w, label: `Last ${n(w.value)}`, off: p.lastOff })),
    ...Object.entries(p.hidden ?? {})
      .filter(([v]) => v.startsWith('last-'))
      .map(([v, c]) => ({ value: v, label: `Last ${n(v)}`, count: c, off: p.lastOff ?? why(v) })),
  ].sort((a, b) => n(a.value) - n(b.value))
  const fields = [scopeField('season', 'Season'), scopeField('event', 'Event')].filter((f) => f.choices.length > 0)
  const isDefault = p.window === p.defaultWindow
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
        {all && <Pick c={{ value: all.value, label: 'All games', count: all.count }} on={p.window === all.value} onPick={() => p.onWindow(all.value)} />}
      </div>
      {patches.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <Control f={fromField} />
          {cur.from && <Control f={toField} />}
          {p.defaultWindow && !isDefault && (
            <button type="button" onClick={() => p.onWindow(p.defaultWindow!)} className="text-label text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
              Back to the default patch
            </button>
          )}
          {isDefault && <span className="text-caption text-faint">Default: the latest patch with enough games</span>}
        </div>
      )}
      {last.length > 0 && (
        <div role="group" aria-label="Recent games" className="flex flex-wrap items-center gap-1">
          <span className="min-w-16 text-label text-muted-foreground">Recent</span>
          {last.map((w) => (
            <Pick key={w.value} c={w} on={p.window === w.value} onPick={() => p.onWindow(w.value)} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The one filter panel of both apps: Games (window), the other API filters, then row filters; below, the result count and every active filter as a removable chip.
 * Narrow screens fold it behind a "Filters (n)" button that opens a sheet.
 */
export function FilterPanel(p: PanelProps) {
  const narrow = useNarrow()
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const win = p.windows.find((w) => w.value === p.window)
  const chips = [
    ...(p.window !== p.defaultWindow ? [{ key: 'games', text: `Games: ${win?.label ?? p.labelOf?.(p.window) ?? p.window}`, remove: () => p.defaultWindow && p.onWindow(p.defaultWindow) }] : []),
    ...p.fields.flatMap((f) =>
      f.values.map((v) => ({ key: `${f.key}:${v}`, text: `${f.label}: ${f.choices.find((c) => c.value === v)?.label ?? v}`, remove: () => f.onChange(f.values.filter((x) => x !== v)), locked: f.required })),
    ),
  ].filter((c) => !('locked' in c && c.locked))
  const clearable = chips.length > 0
  const body = (
    <div className="space-y-3">
      <Games p={p} />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {p.fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
      </div>
    </div>
  )
  const summary = (
    <div className="flex flex-wrap items-center gap-2" aria-live="polite">
      <span className="text-label font-medium text-foreground">
        {p.total !== undefined && `${p.total} ${p.unit}`}
        {p.total !== undefined && ' · '}
        {chips.length} {chips.length === 1 ? 'filter' : 'filters'}
      </span>
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={c.remove} aria-label={`Remove ${c.text}`} className="inline-flex items-center gap-1 rounded-md bg-accent-tint px-2 py-0.5 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
          {c.text}
          <X className="size-3 text-faint" />
        </button>
      ))}
      {clearable && (
        <button type="button" onClick={p.onClear} className="ml-auto text-label text-brand-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
          Clear all
        </button>
      )}
    </div>
  )
  return (
    <section role="group" aria-label="Filters" className="no-print mt-4 rounded-lg border border-border bg-card shadow-2 px-3 py-3">
      {narrow ? (
        <>
          <button type="button" onClick={() => dialog?.showModal()} className="flex w-full items-center justify-between text-label font-medium">
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="size-4" />
              Filters ({chips.length})
            </span>
            <span className="text-faint">{p.total !== undefined && `${p.total} ${p.unit}`}</span>
          </button>
          <dialog
            ref={setDialog}
            onClick={(e) => e.target === dialog && dialog.close()}
            className="m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-popover shadow-3 p-4 text-foreground backdrop:bg-black/50"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-section font-semibold">Filters</h2>
              <button type="button" aria-label="Close" onClick={() => dialog?.close()} className="grid size-8 place-items-center rounded-md hover:bg-accent">
                <X className="size-4" />
              </button>
            </div>
            <Portal.Provider value={dialog ?? undefined}>{body}</Portal.Provider>
            <div className="mt-4 border-t border-border pt-3">{summary}</div>
            <button type="button" onClick={() => dialog?.close()} className="mt-4 w-full rounded-md bg-primary px-3 py-2 text-label font-medium text-primary-foreground">
              Show {p.total ?? ''} {p.unit}
            </button>
          </dialog>
          {clearable && <div className="mt-3">{summary}</div>}
        </>
      ) : (
        <>
          {body}
          <div className="mt-3 border-t border-border pt-3">{summary}</div>
        </>
      )}
    </section>
  )
}
