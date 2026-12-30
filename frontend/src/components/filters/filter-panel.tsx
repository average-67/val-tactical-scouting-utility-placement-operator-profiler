import { type ReactNode, useRef, useState } from 'react'
import { useMedia } from '@/hooks/use-media'
import { useStuck } from '@/hooks/use-stuck'
import { FOLD, leave } from '@/lib/app/leave'
import { unitCount } from '@/lib/text/units'
import type { WindowKind } from '@/lib/nav/window'
import { FilterChip } from './filter-chip'
import { AllFilters, ClearAll, FilterDialog } from './filter-panel-parts'
import { chip } from './filter-portal'
import { listed, namesOf, windowCount } from './filter-split'
import { WindowControls } from './window-fields'
import { windowNames } from './window-parts'
import { Options, Segmented as SelectSegmented } from './select'

export type Choice = {
  value: string
  label: string
  count?: number
  note?: string
  wait?: boolean
  icon?: ReactNode
  off?: string
  hint?: string
  // picks every other choice of its row
  whole?: boolean
}

// the fields that share one button: which games, and who
export type Group = 'games' | 'who'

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
  disabled?: boolean
  group?: Group
}
export type PanelProps = {
  windows: WindowChoice[]
  window: string
  patches?: Choice[]
  ranges?: string[]
  onWindow: (value: string) => void
  fields: Field[]
  answer?: FilterAnswer | null
  total?: number
  unit: string
  onClear: (group?: Group) => void
  loading?: boolean
  actions?: ReactNode
}

type ControlProps = { f: Field }

/** One row inside an open filter: the name, then its choices. */
export function Control({ f }: ControlProps) {
  const id = `flt-${f.key}`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={id} className="text-label text-muted-foreground">
        {f.label}
      </span>
      {f.segmented ? (
        <SelectSegmented f={f} id={id} labelledBy={id} chipStyle={chip} />
      ) : (
        <FieldChip f={f} bare />
      )}
    </div>
  )
}

export const IDLE = 'All'

/** A filter with one list of choices. */
export function FieldChip({
  f,
  idle = IDLE,
  bare,
}: ControlProps & { idle?: string; bare?: boolean }) {
  const picked = f.values.length > 0
  return (
    <FilterChip
      label={f.label}
      text={listed(namesOf(f), idle)}
      icon={f.values.length === 1 && f.choices.find((c) => c.value === f.values[0])?.icon}
      disabled={f.disabled}
      bare={bare}
      remove={picked && !f.required ? () => f.onChange([]) : undefined}
    >
      {(done) => <Options f={f} done={done} />}
    </FilterChip>
  )
}

type RowsProps = { p?: PanelProps; fields: Field[] }

const Rows = ({ p, fields }: RowsProps) => (
  <div className="grid max-w-[42rem] grid-cols-[auto_1fr] items-center justify-items-start gap-3 [&>div]:contents">
    {p && <WindowControls p={p} />}
    {fields.map((f) => (
      <Control key={f.key} f={f} />
    ))}
  </div>
)

type GroupChipProps = { label: string; names: string[]; reset: () => void; children: ReactNode }

/** A filter with several rows of choices: which games, or who. */
const GroupChip = ({ label, names, reset, children }: GroupChipProps) => (
  <FilterChip
    label={label}
    text={listed(names, IDLE)}
    remove={names.length > 0 ? reset : undefined}
    wide
  >
    {() => children}
  </FilterChip>
)

const inGroup = (p: PanelProps, group?: Group) => p.fields.filter((f) => f.group === group)

const gameNames = (p: PanelProps) => [
  ...(p.window ? windowNames(p) : []),
  ...inGroup(p, 'games').flatMap(namesOf),
]

const countOf = (p: PanelProps) =>
  gameNames(p).length +
  inGroup(p, 'who').flatMap(namesOf).length +
  inGroup(p).flatMap((f) => (f.required ? [] : f.values)).length

/** Always the same order: games, the page's own filters, who. */
function ChipRow({ p }: { p: PanelProps }) {
  const who = inGroup(p, 'who')
  return (
    <ul aria-label="Filters in use" className="flex min-w-0 flex-wrap items-center gap-2">
      {p.window && (
        <li>
          <GroupChip label="Games" names={gameNames(p)} reset={() => p.onClear('games')}>
            <Rows p={p} fields={inGroup(p, 'games')} />
          </GroupChip>
        </li>
      )}
      {inGroup(p).map((f) => (
        <li key={f.key}>
          <FieldChip f={f} />
        </li>
      ))}
      {who.length > 0 && (
        <li>
          <GroupChip label="Players" names={who.flatMap(namesOf)} reset={() => p.onClear('who')}>
            <Rows fields={who} />
          </GroupChip>
        </li>
      )}
    </ul>
  )
}

export function FilterPanel(p: PanelProps) {
  const narrow = useMedia('(max-width: 639px)')
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const bar = useRef<HTMLElement>(null)
  const stuck = useStuck(bar)
  const { winCount, winText } = windowCount(p)
  const timed = !!p.window
  const size = p.total ?? winCount
  const count = countOf(p)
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
  const shown = !p.loading && (timed || p.fields.length > 0)
  return (
    <section
      ref={bar}
      role="group"
      aria-label="Filters"
      data-tip-theme="neutral"
      data-stuck={stuck || undefined}
      className="pin no-print mt-(--g)"
    >
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <span className="sr-only" aria-live="polite">
          {p.total !== undefined ? `${unitCount(p.total, p.unit)}, ` : ''}
          {timed && `${winText}, `}
          {unitCount(count, 'filters')}
        </span>
        {shown &&
          (narrow ? (
            <AllFilters count={count} onOpenDialog={() => dialog?.showModal()} />
          ) : (
            <ChipRow p={p} />
          ))}
        {shown && count > 0 && <ClearAll onClear={() => p.onClear()} />}
        {p.actions && <div className="ml-auto flex flex-wrap items-center gap-2">{p.actions}</div>}
      </div>
      {narrow && (
        <FilterDialog
          dialog={dialog}
          setDialog={setDialog}
          shut={shut}
          doneText={
            timed ? `Show ${size === undefined ? p.unit : unitCount(size, p.unit)}` : 'Done'
          }
        >
          <Rows p={timed ? p : undefined} fields={p.fields} />
        </FilterDialog>
      )}
    </section>
  )
}
