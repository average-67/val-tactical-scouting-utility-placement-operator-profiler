import { type ReactNode, useContext, useRef, useState } from 'react'
import { Seg } from '@/components/shared/layout'
import { useMedia } from '@/hooks/use-media'
import { useStuck } from '@/hooks/use-stuck'
import { FOLD, leave } from '@/lib/app/leave'
import { WindowKind, windowLabel } from '@/lib/nav/window'
import { FilterChip } from './filter-chip'
import { AllFilters, ClearAll, FilterDialog } from './filter-panel-parts'
import { Portal, chip } from './filter-portal'
import { listed, namesOf, windowCount } from './filter-split'
import { WindowControls } from './window-fields'
import { windowNames } from './window-parts'
import {
  Dropdown as SelectDropdown,
  Options,
  Segmented as SelectSegmented,
  Select as SelectControl,
  type SelectProps,
} from './select'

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
      <span id={id} className="text-label text-muted-foreground">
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

type RowsProps = { p?: PanelProps; fields: Field[] }

const Rows = ({ p, fields }: RowsProps) => (
  <div className="grid max-w-[42rem] grid-cols-[auto_1fr] items-center justify-items-start gap-3 [&>div]:contents">
    {p && <WindowControls p={p} />}
    {fields.map((f) => (
      <Control key={f.key} f={f} />
    ))}
  </div>
)

type GroupChipProps = {
  label: string
  any: string
  names: string[]
  reset: () => void
  children: ReactNode
}

const GroupChip = ({ label, any, names, reset, children }: GroupChipProps) => (
  <FilterChip
    label={label}
    text={listed(names, any)}
    idle={names.length === 0}
    remove={names.length > 0 ? reset : undefined}
    wide
  >
    {children}
  </FilterChip>
)

const OwnChip = ({ f }: ControlProps) => (
  <FilterChip
    label={f.label.toLowerCase()}
    text={`${f.label}: ${listed(namesOf(f), f.any)}`}
    idle={f.values.length === 0 || f.required}
    remove={!f.required && f.values.length > 0 ? () => f.onChange([]) : undefined}
  >
    <Options f={f} done={() => {}} />
  </FilterChip>
)

const Switch = ({ f }: ControlProps) => (
  <li className="shrink-0">
    <Seg
      label={f.label}
      value={f.values[0] ?? ''}
      options={[
        ['', f.any],
        ...f.choices.map(
          (c) =>
            [
              c.value,
              <span key={c.value} className="flex items-center gap-1.5">
                {c.icon}
                {c.label}
              </span>,
            ] as const,
        ),
      ]}
      onChange={(v) => f.onChange(v ? [v] : [])}
    />
  </li>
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

function ChipRow({ p }: { p: PanelProps }) {
  const [who, own] = [inGroup(p, 'who'), inGroup(p)]
  return (
    <ul aria-label="Active filters" className="flex min-w-0 flex-wrap items-center gap-2">
      {p.window && (
        <GroupChip
          label="games"
          any={windowLabel(WindowKind.all)}
          names={gameNames(p)}
          reset={() => p.onClear('games')}
        >
          <Rows p={p} fields={inGroup(p, 'games')} />
        </GroupChip>
      )}
      {own
        .filter((f) => !f.segmented)
        .map((f) => (
          <OwnChip key={f.key} f={f} />
        ))}
      {who.length > 0 && (
        <GroupChip
          label="who"
          any={who[0].any}
          names={who.flatMap(namesOf)}
          reset={() => p.onClear('who')}
        >
          <Rows fields={who} />
        </GroupChip>
      )}
      {own
        .filter((f) => f.segmented)
        .map((f) => (
          <Switch key={f.key} f={f} />
        ))}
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
      data-stuck={stuck || undefined}
      className="pin no-print mt-(--g)"
    >
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <span className="sr-only" aria-live="polite">
          {p.total !== undefined ? `${p.total} ${p.unit}, ` : ''}
          {timed && `${winText}, `}
          {count} {count === 1 ? 'filter' : 'filters'}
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
          doneText={timed ? `Show ${p.total ?? winCount ?? ''} ${p.unit}` : 'Done'}
        >
          <Rows p={timed ? p : undefined} fields={p.fields} />
        </FilterDialog>
      )}
    </section>
  )
}
