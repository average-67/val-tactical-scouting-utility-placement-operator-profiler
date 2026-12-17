import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { useStagger } from '@/hooks/use-stagger'
import { FOLD, leave } from '@/lib/app/leave'
import { cn } from '@/lib/utils'
import { useMedia } from '@/hooks/use-media'
import { QuickWindows, WindowFields } from './window-fields'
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
  page?: boolean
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
  quick?: boolean
  fields: Field[]
  answer?: { value: string; games: number } | null
  total?: number
  unit: string
  onClear: () => void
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

export function Control({ f }: { f: Field }) {
  const id = `flt-${f.key}`
  const container = useContext(Portal)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={id} className="wipe-in min-w-12 text-label text-muted-foreground">
        {f.label}
        {f.page && <span className="ml-1 text-caption text-faint">(this page)</span>}
      </span>
      {f.segmented ? (
        <SelectSegmented f={f} id={id} labelledBy={id} chipStyle={chip} />
      ) : (
        <SelectDropdown f={f} chipStyle={chip} container={container} />
      )}
    </div>
  )
}

function FilterChip({
  label,
  text,
  remove,
  children,
  wide,
  leaves,
}: {
  label: string
  text: string
  remove?: () => void
  children: ReactNode
  wide?: boolean
  leaves?: boolean
}) {
  const container = useContext(Portal)
  return (
    <li
      data-leaves={leaves || undefined}
      className="dot-in inline-flex shrink-0 items-stretch rounded-md border border-brand bg-accent-tint text-label"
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
              wide ? 'max-h-[75svh] w-[min(46rem,94vw)] overflow-y-auto' : 'w-[min(18rem,90vw)]',
            )}
          >
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {remove && (
        <button
          type="button"
          onClick={(e) => (leaves ? leave([e.currentTarget.closest('li')], remove!) : remove!())}
          aria-label={`Remove ${label}: ${text}`}
          className="grid min-w-6 place-items-center rounded-r-md border-l border-brand/40 px-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </li>
  )
}

function FieldBody({ f, done }: { f: Field; done: () => void }) {
  if (!f.segmented) return <Options f={f} done={done} />
  const id = `chip-${f.key}`
  return <SelectSegmented f={f} id={id} chipStyle={chip} />
}

export function FilterPanel(p: PanelProps) {
  const narrow = useMedia('(max-width: 639px)')
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const stagger = useStagger<HTMLElement>()
  const focusAt = useRef<number | null>(null)
  const used = p.answer?.value ?? p.window
  const name = (v: string) =>
    p.windows.find((w) => w.value === v || w.also?.includes(v))?.label ?? p.labelOf?.(v) ?? v
  const winCount =
    p.answer?.games ??
    p.windows.find((w) => w.value === p.window || w.also?.includes(p.window))?.count
  const cut = p.total !== undefined && winCount !== undefined && p.total !== winCount
  const winText = `${name(used)}${winCount === undefined ? '' : cut ? `, ${p.total} of ${winCount} ${p.unit}` : `, ${winCount} ${p.unit}`}`
  const required = p.fields.filter((f) => f.required)
  const optional = p.fields.filter((f) => !f.required)
  const active = optional.filter((f) => f.values.length > 0)
  const timed = !!p.window
  const n =
    active.reduce((a, f) => a + f.values.length, 0) +
    (timed && p.window !== p.defaultWindow ? 1 : 0)
  const onDefault = p.window === p.defaultWindow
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
  const drop = (i: number, run: () => void) => () => {
    focusAt.current = i
    run()
  }
  const body = (
    <div className="space-y-3">
      {timed && <WindowFields p={p} />}
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {optional.map((f) => (
          <Control key={f.key} f={f} />
        ))}
      </div>
    </div>
  )
  const trigger = `Filters (${n})`
  const clear = n > 0 && (
    <button
      type="button"
      onClick={(e) =>
        leave(
          [
            e.currentTarget,
            ...[...(list.current?.querySelectorAll('li[data-leaves]') ?? [])].reverse(),
          ],
          p.onClear,
        )
      }
      className="wipe-in shrink-0 whitespace-nowrap text-label text-brand-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      Clear all
    </button>
  )
  const all = narrow ? (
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
          className={cn(
            'pop-in z-50 max-h-[75svh] overflow-y-auto rounded-lg border border-border bg-popover p-4 text-foreground shadow-3',
            timed ? 'w-[min(46rem,94vw)]' : 'w-max max-w-[94vw]',
          )}
        >
          {body}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
  return (
    <section ref={stagger} role="group" aria-label="Filters" className="no-print mt-[18px]">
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
          className="flex min-w-0 flex-1 items-center gap-2 max-sm:overflow-x-auto max-sm:py-0.5 max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)] sm:flex-wrap"
        >
          {timed && (
            <FilterChip
              label="window"
              text={winText}
              wide
              remove={
                onDefault
                  ? undefined
                  : drop(0, () => p.defaultWindow && p.onWindow(p.defaultWindow))
              }
            >
              <WindowFields p={p} />
            </FilterChip>
          )}
          {active.flatMap((f, fi) =>
            f.values.map((v) => {
              const text = `${f.label}: ${f.choices.find((c) => c.value === v)?.label ?? v}`
              return (
                <FilterChip
                  key={`${f.key}:${v}`}
                  leaves
                  label={f.label.toLowerCase()}
                  text={text}
                  remove={drop(fi + Number(timed), () =>
                    f.onChange(f.values.filter((x) => x !== v)),
                  )}
                >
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
          onClick={(e) => e.target === dialog && shut()}
          onCancel={(e) => {
            e.preventDefault()
            shut()
          }}
          className="pop-in m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-popover shadow-3 p-4 text-foreground backdrop:bg-black/50"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-section font-semibold">Filters</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={shut}
              className="grid size-8 place-items-center rounded-md hover:bg-accent"
            >
              <X className="size-4" />
            </button>
          </div>
          <Portal.Provider value={dialog ?? undefined}>{body}</Portal.Provider>
          <button
            type="button"
            onClick={shut}
            className="mt-4 w-full rounded-md bg-primary px-3 py-2 text-label font-medium text-primary-foreground"
          >
            {timed ? `Show ${p.total ?? winCount ?? ''} ${p.unit}` : 'Done'}
          </button>
        </dialog>
      )}
    </section>
  )
}
