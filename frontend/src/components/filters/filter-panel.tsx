import { ChevronDown, Map as MapIcon, X } from 'lucide-react'
import { MapImage } from '@/components/shared/map-image'
import { Popover } from 'radix-ui'
import { type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from 'react'
import { useStagger } from '@/hooks/use-stagger'
import { useStuck } from '@/hooks/use-stuck'
import { FOLD, leave } from '@/lib/app/leave'
import { cn } from '@/lib/utils'
import { useMedia } from '@/hooks/use-media'
import { AllFilters, ClearAll, FilterDialog } from './filter-panel-parts'
import { Portal, chip } from './filter-portal'
import { compactCount, splitFields, windowCount } from './filter-split'
import { WindowChips, WindowControls } from './window-fields'
import { windowChanges } from './window-parts'
import {
  Dropdown as SelectDropdown,
  Options,
  Segmented as SelectSegmented,
  Select as SelectControl,
  type SelectProps,
} from './select'
import type { WindowKind } from '@/lib/nav/window'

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

type FilterAnswer = { value: string; games: number }
export type WindowChoice = Choice & { kind: WindowKind }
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
  pin?: boolean // always shown as its own chip, like the map
}
export type PanelProps = {
  windows: WindowChoice[]
  window: string
  defaultWindow?: string
  onWindow: (value: string) => void
  fields: Field[]
  answer?: FilterAnswer | null
  total?: number
  unit: string
  onClear: () => void
  loading?: boolean
  actions?: ReactNode // page buttons at the right end of the filter row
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
  lead?: ReactNode
  label: string
  text: string
  remove?: (li: HTMLElement | null) => void
  removeLabel?: string
  children: ReactNode
  wide?: boolean
  leaves?: boolean
  idle?: boolean
  rank?: string // the filter's key: sets its place in the bar
}

// the bar reads broad to narrow: what (map, weapon), against whom, when (season, event, patch), then
// cuts inside a round; the Filters button comes first, Clear and the page's buttons last
const CHIP_ORDER = [
  'map',
  'weapon',
  'vs',
  'against',
  'window-season',
  'window-event',
  'window-patch',
  'side',
  'class',
  'role',
  'player',
  'agent',
  'ability',
]
const orderOf = (key?: string) => {
  const at = key ? CHIP_ORDER.indexOf(key) : -1
  return at < 0 ? CHIP_ORDER.length + 1 : at + 1
}

export function FilterChip({
  lead,
  label,
  text,
  remove,
  removeLabel,
  children,
  wide,
  leaves,
  idle,
  rank,
}: FilterChipProps) {
  const container = useContext(Portal)
  return (
    <li
      data-leaves={leaves || undefined}
      style={{ order: orderOf(rank) }}
      className={cn(
        'dot-in inline-flex shrink-0 items-stretch rounded-md border text-label transition-colors duration-150 hover:border-brand',
        idle ? 'border-input text-muted-foreground' : 'border-brand bg-accent-tint',
      )}
    >
      <Popover.Root>
        <Popover.Trigger
          data-chip
          aria-label={`Edit ${label}: ${text}`}
          className={cn(
            'flex min-h-[30px] items-center gap-1.5 rounded-l-md px-2.5 py-1 hover:bg-accent-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
            lead && 'gap-2.5 pl-1 font-medium',
            !remove && 'rounded-r-md',
          )}
        >
          {lead}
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
          className="grid min-w-6 place-items-center rounded-r-md border-l border-brand/40 px-1 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </li>
  )
}

// the map is the page's main choice: its chip carries the map's picture
function MapLead({ map }: { map?: string }) {
  return map ? (
    <MapImage map={map} width={40} height={22} />
  ) : (
    <span className="grid h-[22px] w-10 place-items-center rounded-sm bg-secondary">
      <MapIcon aria-hidden className="size-3.5 text-faint" />
    </span>
  )
}

type FieldBodyProps = { f: Field; done: () => void }

function FieldBody({ f, done }: FieldBodyProps) {
  if (!f.segmented) return <Options f={f} done={done} />
  const id = `chip-${f.key}`
  return <SelectSegmented f={f} id={id} chipStyle={chip} />
}

type ActiveChipsProps = {
  pinned: Field[]
  active: Field[]
  loading?: boolean
  drop: (run: () => void) => (li: HTMLElement | null) => void
}

function ActiveChips({ pinned, active, loading, drop }: ActiveChipsProps) {
  return (
    <>
      {!loading &&
        pinned.map((f) => (
          <FilterChip
            key={f.key}
            label={f.label.toLowerCase()}
            text={`${f.label}: ${f.choices.find((c) => c.value === f.values[0])?.label ?? f.any}${f.values.length > 1 ? ` +${f.values.length - 1}` : ''}`}
            lead={f.key === 'map' ? <MapLead map={f.values[0]} /> : undefined}
            rank={f.key}
            idle={f.values.length === 0 || f.required}
            remove={!f.required && f.values.length > 0 ? () => f.onChange([]) : undefined}
            removeLabel={`Reset ${f.label.toLowerCase()}`}
          >
            <FieldBody f={f} done={() => {}} />
          </FilterChip>
        ))}
      {active.flatMap((f) =>
        f.values.map((v) => (
          <FilterChip
            key={`${f.key}:${v}`}
            leaves
            rank={f.key}
            label={f.label.toLowerCase()}
            text={`${f.label}: ${f.choices.find((c) => c.value === v)?.label ?? v}`}
            remove={drop(() => f.onChange(f.values.filter((x) => x !== v)))}
          >
            <FieldBody f={f} done={() => {}} />
          </FilterChip>
        )),
      )}
    </>
  )
}

type LiveSummaryProps = { p: PanelProps; winText?: string; count: number }

function LiveSummary({ p, winText, count }: LiveSummaryProps) {
  return (
    <span className="sr-only" aria-live="polite">
      {p.total !== undefined ? `${p.total} ${p.unit}, ` : ''}
      {winText !== undefined && `${winText}, `}
      {count} {count === 1 ? 'filter' : 'filters'}
    </span>
  )
}

type RowControlsProps = { rows: Field[]; loading?: boolean }

function RowControls({ rows, loading }: RowControlsProps) {
  if (rows.length === 0) return null
  return (
    <div
      key={loading ? 'wait' : 'ready'}
      className={cn('mt-3 flex flex-wrap items-center gap-x-6 gap-y-3', loading && 'invisible')}
    >
      {rows.map((f) => (
        <Control key={f.key} f={f} />
      ))}
    </div>
  )
}

type ChipRowProps = {
  list: RefObject<HTMLUListElement | null>
  p: PanelProps
  all: ReactNode
  clear: ReactNode
  children: ReactNode
}

function ChipRow({ list, p, all, clear, children }: ChipRowProps) {
  return (
    <ul
      ref={list}
      aria-label="Active filters"
      className={cn('flex min-w-0 flex-1 flex-wrap items-center gap-2', p.loading && 'min-h-6.5')}
    >
      {all && <li className="shrink-0">{all}</li>}
      {p.window && <WindowChips p={p} />}
      {children}
      {clear && <li className="order-[90] shrink-0">{clear}</li>}
      {p.actions && (
        <li className="order-[99] ml-auto flex flex-wrap items-center gap-2">{p.actions}</li>
      )}
    </ul>
  )
}

function useChipFocus(count: number) {
  const list = useRef<HTMLUListElement>(null)
  const focusAt = useRef<number | null>(null)
  useEffect(() => {
    if (focusAt.current === null) return
    const at = [...(list.current?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])]
    at[Math.min(focusAt.current, at.length - 1)]?.focus()
    focusAt.current = null
  }, [count])
  const drop = (run: () => void) => (li: HTMLElement | null) => {
    const at = [...(list.current?.querySelectorAll('[data-chip]') ?? [])]
    const chipEl = li?.querySelector('[data-chip]')
    focusAt.current = Math.max(0, chipEl ? at.indexOf(chipEl) : -1)
    run()
  }
  return { list, drop }
}

export function FilterPanel(p: PanelProps) {
  const narrow = useMedia('(max-width: 639px)')
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const stagger = useStagger<HTMLElement>()
  const stuck = useStuck(stagger)
  const { winCount, winText } = windowCount(p)
  const { pinned, rows, optional, active, count, clearable } = splitFields(p, !narrow)
  const { list, drop } = useChipFocus(count)
  const timed = !!p.window
  const shownCount = narrow ? compactCount(count, timed ? windowChanges(p) : 0, pinned) : count
  // the Filters button lists every filter; wider screens also show each as a chip
  const hasBody = optional.length > 0 || timed || pinned.length > 0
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
  const body = (
    <div className="grid grid-cols-[auto_1fr] items-center justify-items-start gap-x-3 gap-y-3 [&>div]:contents">
      {timed && <WindowControls p={p} />}
      {pinned.map((f) => (
        <Control key={f.key} f={f} />
      ))}
      {optional.map((f) => (
        <Control key={f.key} f={f} />
      ))}
    </div>
  )
  const clear = clearable && <ClearAll list={list} onClear={p.onClear} />
  const all =
    p.loading || !hasBody ? null : (
      <AllFilters narrow={narrow} count={shownCount} onOpenDialog={() => dialog?.showModal()}>
        {body}
      </AllFilters>
    )
  return (
    <section
      ref={stagger}
      role="group"
      aria-label="Filters"
      data-stuck={stuck || undefined}
      className="pin no-print mt-(--g)"
    >
      <div className="flex items-center gap-2 max-sm:min-h-7.5">
        <LiveSummary p={p} winText={timed ? winText : undefined} count={shownCount} />
        {narrow ? (
          <>
            {all}
            {clear && <span className="ml-auto">{clear}</span>}
          </>
        ) : (
          <ChipRow list={list} p={p} all={all} clear={clear}>
            <ActiveChips pinned={pinned} active={active} loading={p.loading} drop={drop} />
          </ChipRow>
        )}
      </div>
      <RowControls rows={rows} loading={p.loading} />
      {narrow && (
        <FilterDialog
          dialog={dialog}
          setDialog={setDialog}
          shut={shut}
          doneText={timed ? `Show ${p.total ?? winCount ?? ''} ${p.unit}` : 'Done'}
        >
          {body}
        </FilterDialog>
      )}
    </section>
  )
}
