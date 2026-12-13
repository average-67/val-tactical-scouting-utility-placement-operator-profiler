import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { createContext, type KeyboardEvent, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** One option. `off` is the reason it cannot be picked now; it is shown, never hidden. */
export type Choice = { value: string; label: string; count?: number; /** A sample with its unit, e.g. "8 games": shown instead of a bare count. */ note?: string; icon?: ReactNode; off?: string; /** A tooltip that explains the label. */ hint?: string }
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
  /** All games and the Recent chips sit in the bar itself, one click away; the rest stays behind Filters. */
  quick?: boolean
  fields: Field[]
  /** The window the answer counted, echoed by the API: the window chip's label and count come from it, never from a guess. */
  answer?: { value: string; games: number } | null
  /** Games (or maps) behind the page after every filter; the unit is "games" or "maps". */
  total?: number
  unit: string
  onClear: () => void
}

const Portal = createContext<HTMLElement | undefined>(undefined)
const count = (c: Choice) => (c.note ? <span className="xn">{c.note}</span> : c.count === undefined ? null : <span className="xn">{c.count}</span>)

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

/** The reasons of the greyed choices of one group, as text under it: each reason once, with the choices it covers. */
function Reasons({ id, choices }: { id: string; choices: Choice[] }) {
  const why = new Map<string, string[]>()
  choices.filter((c) => c.off).forEach((c) => why.set(c.off!, [...(why.get(c.off!) ?? []), c.label]))
  if (why.size === 0) return null
  return (
    <p id={id} className="basis-full text-caption text-faint">
      {[...why].map(([text, labels]) => (why.size === 1 && labels.length === choices.length ? text : `${labels.join(', ')}: ${text}`)).join('. ')}
    </p>
  )
}

function Pick({ c, on, onPick, describedBy }: { c: Choice; on: boolean; onPick: () => void; describedBy?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-disabled={!!c.off} aria-describedby={c.off ? describedBy : undefined} title={c.off ?? c.hint} onClick={() => !c.off && onPick()} className={cn(chip(on, !!c.off), on && 'chip-in')}>
      {c.icon}
      {c.label}
      {count(c)}
    </button>
  )
}

/** The search box and the options of one field; `done` closes the popover that holds it. */
function Options({ f, done }: { f: Field; done: () => void }) {
  const [q, setQ] = useState('')
  const shown = f.choices.filter((c) => c.label.toLowerCase().includes(q.trim().toLowerCase()))
  const toggle = (c: Choice) => {
    if (c.off) return
    const has = f.values.includes(c.value)
    if (f.multi) f.onChange(has ? f.values.filter((v) => v !== c.value) : [...f.values, c.value])
    else {
      f.onChange(has && !f.required ? [] : [c.value])
      done()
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
    <div onKeyDown={move}>
      <label className="flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 focus-within:outline-2 focus-within:outline-ring">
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
              if (!f.multi) done()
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
    </div>
  )
}

const menu = 'z-50 w-[min(18rem,90vw)] rounded-lg border border-border bg-popover p-2 text-foreground shadow-3'

/** Searchable single or multiple choice in a popover; the trigger names what is chosen. */
function Dropdown({ f, className }: { f: Field; className?: string }) {
  const [open, setOpen] = useState(false)
  const container = useContext(Portal)
  const names = f.values.map((v) => f.choices.find((c) => c.value === v)?.label ?? v)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={cn(chip(f.values.length > 0), 'max-w-[16rem]', className)} aria-label={`${f.label}: ${names.join(', ') || f.any}`}>
        <span className="truncate">{names.length > 1 ? `${names[0]} +${names.length - 1}` : (names[0] ?? f.any)}</span>
        <ChevronDown className="size-3.5 shrink-0 text-faint" />
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content align="start" sideOffset={6} className={menu}>
          <Options f={f} done={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** The one select of the app, for any list of choices: the same dropdown as the filter panel. `any` is the empty choice; none when `required`. */
export function Select({ label, value, options, onChange, any, required, disabled, className }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; any?: string; required?: boolean; disabled?: boolean; className?: string }) {
  const f: Field = { key: label, label, any: any ?? 'Any', required, choices: options, values: value ? [value] : [], onChange: (v) => onChange(v[0] ?? '') }
  if (disabled)
    return (
      <span aria-disabled className={cn(chip(false, true), 'max-w-[16rem]', className)} aria-label={`${label}: ${options.find((o) => o.value === value)?.label ?? f.any}`}>
        <span className="truncate">{options.find((o) => o.value === value)?.label ?? f.any}</span>
      </span>
    )
  return <Dropdown f={f} className={className} />
}

function Control({ f }: { f: Field }) {
  const id = `flt-${f.key}`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={id} className="min-w-16 text-label text-muted-foreground">
        {f.label}
        {f.page && <span className="ml-1 text-caption text-faint">(this page)</span>}
      </span>
      {f.segmented ? (
        <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-1">
          {!f.required && <Pick c={{ value: '', label: f.any }} on={f.values.length === 0} onPick={() => f.onChange([])} />}
          {f.choices.map((c) => (
            <Pick key={c.value} c={c} on={f.values.includes(c.value)} describedBy={`${id}-why`} onPick={() => f.onChange(f.values.includes(c.value) && !f.required ? [] : [c.value])} />
          ))}
          <Reasons id={`${id}-why`} choices={f.choices} />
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

const lastN = (v: string) => Number(v.slice(5))

/**
 * The Recent chips: Last N with the games it keeps. A window that would differ from another by a single game is greyed (privacy floor);
 * "Last 10, 8 kept" when games alone in their event were dropped.
 */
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
          hint: dropped > 0 ? `${dropped} ${dropped === 1 ? `${one} was the only one` : `${p.unit} were the only ones`} of their event and ${dropped === 1 ? 'is' : 'are'} never shown alone` : undefined,
          off: p.lastOff,
        }
      }),
    ...Object.keys(p.hidden ?? {})
      .filter((v) => v.startsWith('last-'))
      .map((v) => ({ value: v, label: `Last ${lastN(v)}`, off: p.lastOff ?? `Not offered: it differs from a longer window by one ${one}, which would reveal that ${one}'s numbers` })),
  ].sort((a, b) => lastN(a.value) - lastN(b.value))
}

/** All games and the Recent chips, in the bar: the simple choices a coach makes first. */
function QuickWindows({ p }: { p: PanelProps }) {
  const all = p.windows.find((w) => w.kind === 'all')
  const last = lastChoices(p).filter((c) => lastN(c.value) >= 10 || c.off)
  if (!all && last.length === 0) return null
  return (
    <li className="shrink-0">
      <div role="group" aria-label="Recent games" className="relative flex items-center gap-1">
        {all && <Pick c={{ value: all.value, label: 'All games' }} on={p.window === all.value || !!all.also?.includes(p.window)} onPick={() => p.onWindow(all.value)} />}
        {last.map((w) => (
          <Pick key={w.value} c={w} on={p.window === w.value} describedBy="flt-quick-why" onPick={() => p.onWindow(w.value)} />
        ))}
        <span id="flt-quick-why" className="sr-only">
          {[...new Set(last.flatMap((c) => c.off ?? []))].join('. ')}
        </span>
      </div>
    </li>
  )
}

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
    choices: patches.map((x) => ({ ...x, note: x.count === undefined ? undefined : `${x.count} ${p.unit}`, off: firstTo(x.value) ? undefined : `No served range starts at ${x.label} here` })),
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
          const c = served.get(key)?.count ?? p.hidden?.[key]
          return { ...x, note: c === undefined ? undefined : `${c} ${p.unit}`, off: pick(cur.from, x.value) }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  const last = lastChoices(p)
  const fields = [scopeField('season', 'Season'), scopeField('event', 'Event')].filter((f) => f.choices.length > 0)
  const isDefault = p.window === p.defaultWindow
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
        {all && <Pick c={{ value: all.value, label: 'All games', note: `${all.count} ${p.unit}` }} on={p.window === all.value} onPick={() => p.onWindow(all.value)} />}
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
            <Pick key={w.value} c={w} on={p.window === w.value} describedBy="flt-recent-why" onPick={() => p.onWindow(w.value)} />
          ))}
          <Reasons id="flt-recent-why" choices={last} />
        </div>
      )}
    </div>
  )
}

/** One chip of the bar: its body opens a popover with only that filter; the cross removes it. */
function FilterChip({ label, text, remove, children, wide }: { label: string; text: string; remove?: () => void; children: ReactNode; wide?: boolean }) {
  const container = useContext(Portal)
  return (
    <li className="inline-flex shrink-0 items-stretch rounded-md border border-brand bg-accent-tint text-label">
      <Popover.Root>
        <Popover.Trigger data-chip aria-label={`Edit ${label}: ${text}`} className={cn('flex min-h-6 items-center gap-1.5 rounded-l-md px-2.5 py-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring', !remove && 'rounded-r-md')}>
          <span>{text}</span>
          <ChevronDown aria-hidden className="size-3 text-faint" />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content align="start" sideOffset={6} collisionPadding={12} className={cn('z-50 rounded-lg border border-border bg-popover p-3 text-foreground shadow-3', wide ? 'max-h-[75svh] w-[min(46rem,94vw)] overflow-y-auto' : 'w-[min(18rem,90vw)]')}>
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {remove && (
        <button type="button" onClick={remove} aria-label={`Remove ${label}: ${text}`} className="grid min-w-6 place-items-center rounded-r-md border-l border-brand/40 px-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </li>
  )
}

/** A field's own control inside a chip's popover. */
function FieldBody({ f, done }: { f: Field; done: () => void }) {
  if (!f.segmented) return <Options f={f} done={done} />
  const id = `chip-${f.key}`
  return (
    <div role="group" aria-label={f.label} className="flex flex-wrap items-center gap-1">
      {!f.required && <Pick c={{ value: '', label: f.any }} on={f.values.length === 0} onPick={() => f.onChange([])} />}
      {f.choices.map((c) => (
        <Pick key={c.value} c={c} on={f.values.includes(c.value)} describedBy={`${id}-why`} onPick={() => f.onChange(f.values.includes(c.value) && !f.required ? [] : [c.value])} />
      ))}
      <Reasons id={`${id}-why`} choices={f.choices} />
    </div>
  )
}

/**
 * The one filter bar of both apps, under the page title: the window with the count the answer reported, one chip per active filter (its body edits just that
 * filter, its cross removes it), then "Filters" for the full panel and "Clear all". Narrow screens put "Filters" first, the chips scroll sideways, and the panel is a bottom sheet.
 */
export function FilterPanel(p: PanelProps) {
  const narrow = useNarrow()
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const focusAt = useRef<number | null>(null)
  const used = p.answer?.value ?? p.window
  const name = (v: string) => p.windows.find((w) => w.value === v || w.also?.includes(v))?.label ?? p.labelOf?.(v) ?? v
  const winCount = p.answer?.games ?? p.windows.find((w) => w.value === p.window || w.also?.includes(p.window))?.count
  const cut = p.total !== undefined && winCount !== undefined && p.total !== winCount
  const winText = `${name(used)}${winCount === undefined ? '' : cut ? `, ${p.total} of ${winCount} ${p.unit}` : `, ${winCount} ${p.unit}`}`
  // a page's required switch (a weapon, a map) stays in the page, under the bar
  const required = p.fields.filter((f) => f.required)
  const optional = p.fields.filter((f) => !f.required)
  const active = optional.filter((f) => f.values.length > 0)
  const n = active.reduce((a, f) => a + f.values.length, 0) + (p.window !== p.defaultWindow ? 1 : 0)
  const onDefault = p.window === p.defaultWindow
  useEffect(() => {
    if (focusAt.current === null) return
    const at = [...(list.current?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])]
    at[Math.min(focusAt.current, at.length - 1)]?.focus()
    focusAt.current = null
  }, [n])
  const drop = (i: number, run: () => void) => () => {
    focusAt.current = i
    run()
  }
  const body = (
    <div className="space-y-3">
      <Games p={p} />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {optional.map((f) => (
          <Control key={f.key} f={f} />
        ))}
      </div>
    </div>
  )
  const trigger = `Filters (${n})`
  const clear = n > 0 && (
    <button type="button" onClick={p.onClear} className="shrink-0 whitespace-nowrap text-label text-brand-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
      Clear all
    </button>
  )
  const all = narrow ? (
    <button type="button" onClick={() => dialog?.showModal()} className={cn(chip(n > 0), 'shrink-0 whitespace-nowrap')}>
      <SlidersHorizontal aria-hidden className="size-3.5" />
      {trigger}
    </button>
  ) : (
    <Popover.Root>
      <Popover.Trigger className={cn(chip(false), 'shrink-0 whitespace-nowrap')}>
        <SlidersHorizontal aria-hidden className="size-3.5" />
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} aria-label="All filters" className="z-50 max-h-[75svh] w-[min(46rem,94vw)] overflow-y-auto rounded-lg border border-border bg-popover p-4 text-foreground shadow-3">
          {body}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
  return (
    <section role="group" aria-label="Filters" className="no-print mt-4">
      <div className="flex items-center gap-2">
      <span className="sr-only" aria-live="polite">
        {p.total !== undefined ? `${p.total} ${p.unit}, ` : ''}
        {winText}, {n} {n === 1 ? 'filter' : 'filters'}
      </span>
      {narrow && all}
      <ul ref={list} aria-label="Active filters" className="flex min-w-0 flex-1 items-center gap-2 max-sm:overflow-x-auto max-sm:py-0.5 max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)] sm:flex-wrap">
        <FilterChip label="window" text={winText} wide remove={onDefault ? undefined : drop(0, () => p.defaultWindow && p.onWindow(p.defaultWindow))}>
          <Games p={p} />
        </FilterChip>
        {active.flatMap((f, fi) =>
          f.values.map((v) => {
            const text = `${f.label}: ${f.choices.find((c) => c.value === v)?.label ?? v}`
            return (
              <FilterChip key={`${f.key}:${v}`} label={f.label.toLowerCase()} text={text} remove={drop(fi + 1, () => f.onChange(f.values.filter((x) => x !== v)))}>
                <FieldBody f={f} done={() => {}} />
              </FilterChip>
            )
          }),
        )}
        {p.quick && <QuickWindows p={p} />}
        {!narrow && <li className="shrink-0">{all}</li>}
        {!narrow && clear && <li className="shrink-0">{clear}</li>}
      </ul>
      {narrow && clear}
      </div>
      {required.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
          {required.map((f) => (
            <Control key={f.key} f={f} />
          ))}
        </div>
      )}
      {narrow && (
        <dialog
          ref={setDialog}
          aria-label="Filters"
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
          <button type="button" onClick={() => dialog?.close()} className="mt-4 w-full rounded-md bg-primary px-3 py-2 text-label font-medium text-primary-foreground">
            Show {p.total ?? winCount ?? ''} {p.unit}
          </button>
        </dialog>
      )}
    </section>
  )
}
