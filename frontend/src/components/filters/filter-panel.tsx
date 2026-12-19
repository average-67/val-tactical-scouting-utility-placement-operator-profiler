import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { useStagger } from '@/hooks/use-stagger'
import { useStuck } from '@/hooks/use-stuck'
import { FOLD, leave } from '@/lib/app/leave'
import { cn } from '@/lib/utils'
import { useMedia } from '@/hooks/use-media'
import { WindowChips, windowFields } from './window-fields'
import {
  Dropdown as SelectDropdown,
  Options,
  Pick as SelectPick,
  Reasons,
  Segmented as SelectSegmented,
  Select as SelectControl,
  type PickProps,
  type SelectProps,
} from './select'
import { Button } from '@/components/ui/button'

export { Reasons }

export type Choice = {
  value: string
  label: string
  count?: number
  note?: string
  wait?: boolean
  icon?: ReactNode
  off?: string
  hint?: string
}
export type WindowKind =
  | 'meta'
  | 'season'
  | 'event'
  | 'all'
  | 'range'
  | 'season_range'
  | 'event_range'
  | 'last'
export type WindowChoice = Choice & { kind: WindowKind; also?: string[] }
export type Field = {
  key: string
  label: string
  choices: Choice[]
  values: string[]
  onChange: (values: string[]) => void
  any: string
  multi?: boolean
  segmented?: boolean
  required?: boolean
}
export type PanelProps = {
  windows: WindowChoice[]
  window: string
  defaultWindow?: string
  onWindow: (value: string) => void
  patches?: (Choice & { scopes?: string[] })[]
  hidden?: Record<string, number>
  labelOf?: (value: string) => string
  lastOff?: string
  fields: Field[]
  answer?: { value: string; games: number } | null
  total?: number
  unit: string
  onClear: () => void
  loading?: boolean
}

const Portal = createContext<HTMLElement | undefined>(undefined)
const chip = (on: boolean, off?: boolean) =>
  cn(
    'dot-in inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 rounded-chip border px-2 py-1 font-label text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    on
      ? 'border-brand bg-accent-tint font-medium text-foreground'
      : 'border-input text-muted-foreground [--dot-fill:transparent] hover:border-line-strong hover:text-foreground',
    off && 'cursor-not-allowed opacity-45 hover:border-input hover:text-muted-foreground',
  )

export function Pick(p: PickProps) {
  return <SelectPick {...p} chipStyle={chip} />
}

export function Select(p: SelectProps) {
  const container = useContext(Portal)
  return <SelectControl {...p} chipStyle={chip} container={container} />
}

type ControlProps = { f: Field }

export function Control({ f }: ControlProps) {
  const id = `flt-${f.key}`
  const container = useContext(Portal)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={id} className="wipe-in text-label text-muted-foreground">
        {f.label}
      </span>
      {f.segmented ? (
        <SelectSegmented f={f} id={id} labelledBy={id} chipStyle={chip} />
      ) : (
        <SelectDropdown f={f} chipStyle={chip} container={container} />
      )}
    </div>
  )
}

type FilterChipProps = {
  label: string
  text: string
  remove?: (li: HTMLElement | null) => void
  removeLabel?: string
  children: ReactNode
  wide?: boolean
  leaves?: boolean
  idle?: boolean
}

export function FilterChip({
  label,
  text,
  remove,
  removeLabel,
  children,
  wide,
  leaves,
  idle,
}: FilterChipProps) {
  const container = useContext(Portal)
  return (
    <li
      data-leaves={leaves || undefined}
      className={cn(
        'dot-in inline-flex shrink-0 items-stretch rounded-md border text-label',
        idle ? 'border-input text-muted-foreground' : 'border-brand bg-accent-tint',
      )}
    >
      <Popover.Root>
        <Popover.Trigger
          data-chip
          aria-label={`Edit ${label}: ${text}`}
          className={cn(
            'flex min-h-6 items-center gap-1.5 rounded-l-md px-2.5 py-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
            !remove && 'rounded-r-md',
          )}
        >
          <span>{text}</span>
          <ChevronDown aria-hidden className="size-3 text-faint" />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className={cn(
              'pop-in z-50 rounded-lg border border-border bg-popover p-3 text-foreground shadow-3',
              wide ? 'max-h-[75svh] w-max max-w-[94vw] overflow-y-auto' : 'w-[min(18rem,90vw)]',
            )}
          >
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {remove && (
        <button
          type="button"
          onClick={(e) => {
            const li = e.currentTarget.closest('li')
            if (leaves) return leave([li], () => remove!(li))
            remove!(li)
            li?.querySelector<HTMLElement>('[data-chip]')?.focus()
          }}
          aria-label={removeLabel ?? `Remove ${label}: ${text}`}
          className="grid min-w-6 place-items-center rounded-r-md border-l border-brand/40 px-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </li>
  )
}

type FieldBodyProps = { f: Field; done: () => void }

function FieldBody({ f, done }: FieldBodyProps) {
  if (!f.segmented) return <Options f={f} done={done} />
  const id = `chip-${f.key}`
  return <SelectSegmented f={f} id={id} chipStyle={chip} />
}

function windowCount(p: PanelProps) {
  const used = p.answer?.value ?? p.window
  const name =
    p.windows.find((w) => w.value === used || w.also?.includes(used))?.label ??
    p.labelOf?.(used) ??
    used
  const winCount =
    p.answer?.games ??
    p.windows.find((w) => w.value === p.window || w.also?.includes(p.window))?.count
  if (winCount === undefined) return { winCount, winText: name }
  const cut = p.total !== undefined && p.total !== winCount
  return { winCount, winText: `${name}, ${cut ? `${p.total} of ${winCount}` : winCount} ${p.unit}` }
}

export function FilterPanel(p: PanelProps) {
  const narrow = useMedia('(max-width: 639px)')
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const stagger = useStagger<HTMLElement>()
  const stuck = useStuck(stagger)
  const focusAt = useRef<number | null>(null)
  const { winCount, winText } = windowCount(p)
  const baked = (f: Field) => !f.segmented && (f.required || f.key === 'map')
  const pinned = p.fields.filter(baked)
  const rows = p.fields.filter((f) => f.required && f.segmented)
  const optional = [
    ...(p.window ? windowFields(p) : []),
    ...p.fields.filter((f) => !f.required && !baked(f)),
  ]
  const active = optional.filter((f) => f.values.length > 0)
  const timed = !!p.window
  const n = active.reduce((a, f) => a + f.values.length, 0)
  const moved = timed && p.window !== p.defaultWindow
  useEffect(() => {
    if (focusAt.current === null) return
    const at = [...(list.current?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])]
    at[Math.min(focusAt.current, at.length - 1)]?.focus()
    focusAt.current = null
  }, [n])
  const shut = () =>
    dialog &&
    leave(
      [dialog],
      () => {
        dialog.close()
        dialog.getAnimations().forEach((a) => a.cancel())
      },
      FOLD,
    )
  const drop = (run: () => void) => (li: HTMLElement | null) => {
    const at = [...(list.current?.querySelectorAll('[data-chip]') ?? [])]
    focusAt.current = Math.max(0, at.indexOf(li?.querySelector('[data-chip]') as Element))
    run()
  }
  const body = (
    <div className="grid grid-cols-[auto_1fr] items-center justify-items-start gap-x-3 gap-y-3 [&>div]:contents">
      {optional.map((f) => (
        <Control key={f.key} f={f} />
      ))}
    </div>
  )
  const trigger = (
    <>
      Filters <span className="inline-block min-w-[2ch] text-left">{n}</span>
    </>
  )
  const picked = pinned.some((f) => !f.required && f.values.length > 0)
  const clear = (n > 0 || moved || picked) && !p.loading && (
    <Button
      onClick={(e) =>
        leave(
          [
            e.currentTarget,
            ...[...(list.current?.querySelectorAll('li[data-leaves]') ?? [])].reverse(),
          ],
          p.onClear,
        )
      }
      variant="link"
      className="wipe-in shrink-0 whitespace-nowrap text-label text-brand-2"
    >
      Clear all
    </Button>
  )
  const all =
    p.loading || optional.length === 0 ? null : narrow ? (
      <button
        type="button"
        onClick={() => dialog?.showModal()}
        className={cn(chip(n > 0), 'shrink-0 whitespace-nowrap')}
      >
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
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            aria-label="All filters"
            className="pop-in z-50 max-h-[75svh] w-max max-w-[94vw] overflow-y-auto rounded-lg border border-border bg-popover p-4 text-foreground shadow-3"
          >
            {body}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    )
  return (
    <section
      ref={stagger}
      role="group"
      aria-label="Filters"
      data-stuck={stuck || undefined}
      className="pin no-print mt-[18px]"
    >
      <div className="flex items-center gap-2">
        <span className="sr-only" aria-live="polite">
          {p.total !== undefined ? `${p.total} ${p.unit}, ` : ''}
          {timed && `${winText}, `}
          {n} {n === 1 ? 'filter' : 'filters'}
        </span>
        {narrow && all}
        <ul
          ref={list}
          aria-label="Active filters"
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 max-sm:overflow-x-auto max-sm:py-0.5 max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)] sm:flex-wrap',
            p.loading && 'min-h-6.5 max-sm:min-h-7.5',
          )}
        >
          {!narrow && all && <li className="shrink-0">{all}</li>}
          {timed && <WindowChips p={p} />}
          {!p.loading &&
            pinned.map((f) => (
              <FilterChip
                key={f.key}
                label={f.label.toLowerCase()}
                text={`${f.label}: ${f.choices.find((c) => c.value === f.values[0])?.label ?? f.any}`}
                idle={f.values.length === 0}
                remove={!f.required && f.values.length > 0 ? () => f.onChange([]) : undefined}
                removeLabel={`Reset ${f.label.toLowerCase()}`}
              >
                <FieldBody f={f} done={() => {}} />
              </FilterChip>
            ))}
          {active.flatMap((f) =>
            f.values.map((v) => {
              const text = `${f.label}: ${f.choices.find((c) => c.value === v)?.label ?? v}`
              return (
                <FilterChip
                  key={`${f.key}:${v}`}
                  leaves
                  label={f.label.toLowerCase()}
                  text={text}
                  remove={drop(() => f.onChange(f.values.filter((x) => x !== v)))}
                >
                  <FieldBody f={f} done={() => {}} />
                </FilterChip>
              )
            }),
          )}
          {!narrow && clear && <li className="shrink-0">{clear}</li>}
        </ul>
        {narrow && clear}
      </div>
      {rows.length > 0 && (
        <div
          key={p.loading ? 'wait' : 'ready'}
          className={cn(
            'mt-3 flex flex-wrap items-center gap-x-6 gap-y-3',
            p.loading && 'invisible',
          )}
        >
          {rows.map((f) => (
            <Control key={f.key} f={f} />
          ))}
        </div>
      )}
      {narrow && (
        <dialog
          ref={setDialog}
          aria-label="Filters"
          onClick={(e) => e.target === dialog && shut()}
          onCancel={(e) => {
            e.preventDefault()
            shut()
          }}
          className="pop-in m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-popover shadow-3 p-4 text-foreground backdrop:bg-black/50"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-section font-semibold">Filters</h2>
            <Button aria-label="Close" onClick={shut} variant="ghost" size="icon">
              <X className="size-4" />
            </Button>
          </div>
          <Portal.Provider value={dialog ?? undefined}>{body}</Portal.Provider>
          <Button onClick={shut} className="mt-4 w-full px-3 py-2 text-label font-medium">
            {timed ? `Show ${p.total ?? winCount ?? ''} ${p.unit}` : 'Done'}
          </Button>
        </dialog>
      )}
    </section>
  )
}
