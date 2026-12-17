import { Check, ChevronDown, Search } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type KeyboardEvent, useState } from 'react'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import type { Choice, Field } from './filter-panel'

const count = (c: Choice) =>
  c.note ? (
    <span className={cn('xn', c.wait && 'invisible')}>{c.note}</span>
  ) : c.count === undefined ? null : (
    <span className="xn">{c.count}</span>
  )
export type ChipStyle = (on: boolean, off?: boolean) => string
export type PickProps = { c: Choice; on: boolean; onPick: () => void; describedBy?: string }
export type SelectProps = {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  any?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function Reasons({ id, choices }: { id: string; choices: Choice[] }) {
  const why = new Map<string, string[]>()
  choices
    .filter((c) => c.off)
    .forEach((c) => why.set(c.off!, [...(why.get(c.off!) ?? []), c.label]))
  if (why.size === 0) return null
  return (
    <p id={id} className="wipe-in basis-full text-caption text-faint">
      {[...why]
        .map(([text, labels]) =>
          why.size === 1 && labels.length === choices.length
            ? text
            : `${labels.join(', ')}: ${text}`,
        )
        .join('. ')}
    </p>
  )
}

export function Pick({
  c,
  on,
  onPick,
  describedBy,
  chipStyle,
}: PickProps & { chipStyle: ChipStyle }) {
  return (
    <Tip tip={c.off ?? c.hint}>
      <button
        type="button"
        aria-pressed={on}
        aria-disabled={!!c.off}
        {...(c.off && describedBy ? { 'aria-describedby': describedBy } : {})}
        onClick={() => !c.off && onPick()}
        className={cn(chipStyle(on, !!c.off), on && 'chip-in')}
      >
        {c.icon}
        {c.label}
        {count(c)}
      </button>
    </Tip>
  )
}

export function Segmented({
  f,
  id,
  labelledBy,
  chipStyle,
}: {
  f: Field
  id: string
  labelledBy?: string
  chipStyle: ChipStyle
}) {
  return (
    <div
      role="group"
      aria-label={labelledBy ? undefined : f.label}
      aria-labelledby={labelledBy}
      className="flex flex-wrap items-center gap-2"
    >
      {!f.required && (
        <Pick
          c={{ value: '', label: f.any }}
          on={f.values.length === 0}
          onPick={() => f.onChange([])}
          chipStyle={chipStyle}
        />
      )}
      {f.choices.map((c) => (
        <Pick
          key={c.value}
          c={c}
          on={f.values.includes(c.value)}
          describedBy={`${id}-why`}
          onPick={() => f.onChange(f.values.includes(c.value) && !f.required ? [] : [c.value])}
          chipStyle={chipStyle}
        />
      ))}
      {f.choices.some((c) => c.wait) ? (
        <p aria-hidden className="invisible basis-full text-caption">
          Held in too few rounds; 8+ needed
        </p>
      ) : (
        <Reasons id={`${id}-why`} choices={f.choices} />
      )}
    </div>
  )
}

export function Options({ f, done }: { f: Field; done: () => void }) {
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
      <label className="flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        <Search className="size-3.5 text-faint" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) =>
            e.key === 'Enter' &&
            shown.find((c) => !c.off) &&
            toggle(shown.find((c) => !c.off) as Choice)
          }
          placeholder={`Search ${f.label.toLowerCase()}`}
          aria-label={`Search ${f.label.toLowerCase()}`}
          className="w-full bg-transparent text-label outline-none"
        />
      </label>
      <div
        role="listbox"
        aria-multiselectable={f.multi}
        aria-label={f.label}
        className="mt-2 max-h-64 overflow-y-auto"
      >
        {!f.required && (
          <button
            type="button"
            role="option"
            aria-selected={f.values.length === 0}
            onClick={() => {
              f.onChange([])
              if (!f.multi) done()
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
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
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
              c.off && 'cursor-not-allowed opacity-45',
            )}
          >
            <span className="w-4 shrink-0">
              {f.values.includes(c.value) && <Check className="size-3.5 text-brand" />}
            </span>
            {c.icon}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{c.label}</span>
              {c.off && <span className="block text-caption text-faint">{c.off}</span>}
            </span>
            {count(c)}
          </button>
        ))}
        {shown.length === 0 && (
          <p className="px-2 py-3 text-label text-faint">Nothing matches "{q}".</p>
        )}
      </div>
    </div>
  )
}

const menu =
  'pop-in z-50 w-[min(18rem,90vw)] rounded-lg border border-border bg-popover p-2 text-foreground shadow-3'

export function Dropdown({
  f,
  className,
  chipStyle,
  container,
}: {
  f: Field
  className?: string
  chipStyle: ChipStyle
  container?: HTMLElement
}) {
  const [open, setOpen] = useState(false)
  const names = f.values.map((v) => f.choices.find((c) => c.value === v)?.label ?? v)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={cn(chipStyle(f.values.length > 0), 'max-w-[16rem]', className)}
        aria-label={`${f.label}: ${names.join(', ') || f.any}`}
      >
        <span className="truncate">
          {names.length > 1 ? `${names[0]} +${names.length - 1}` : (names[0] ?? f.any)}
        </span>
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

export function Select({
  label,
  value,
  options,
  onChange,
  any,
  required,
  disabled,
  className,
  chipStyle,
  container,
}: SelectProps & { chipStyle: ChipStyle; container?: HTMLElement }) {
  const f: Field = {
    key: label,
    label,
    any: any ?? 'Any',
    required,
    choices: options,
    values: value ? [value] : [],
    onChange: (v) => onChange(v[0] ?? ''),
  }
  if (disabled)
    return (
      <span
        aria-disabled
        className={cn(chipStyle(false, true), 'max-w-[16rem]', className)}
        aria-label={`${label}: ${options.find((o) => o.value === value)?.label ?? f.any}`}
      >
        <span className="truncate">{options.find((o) => o.value === value)?.label ?? f.any}</span>
      </span>
    )
  return <Dropdown f={f} className={className} chipStyle={chipStyle} container={container} />
}
