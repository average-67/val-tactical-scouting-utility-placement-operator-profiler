import { type ReactNode, useContext } from 'react'
import { useStagger } from '@/hooks/use-stagger'
import { useStuck } from '@/hooks/use-stuck'
import { leave } from '@/lib/app/leave'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Portal, chip } from './filter-portal'
import { splitFields, windowCount } from './filter-split'
import { WindowControls } from './window-fields'
import {
  Dropdown as SelectDropdown,
  Segmented as SelectSegmented,
  Select as SelectControl,
  type SelectProps,
} from './select'
import type { WindowKind } from '@/api/generated'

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

type PatchChoice = Choice & { scopes?: string[] }

type FilterAnswer = { value: string; games: number }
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
  patches?: PatchChoice[]
  hidden?: Record<string, number>
  labelOf?: (value: string) => string
  lastOff?: string
  fields: Field[]
  answer?: FilterAnswer | null
  total?: number
  unit: string
  onClear: () => void
  loading?: boolean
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

type ClearAllProps = { onClear: () => void }

function ClearAll({ onClear }: ClearAllProps) {
  return (
    <Button
      onClick={(e) => leave([e.currentTarget], onClear)}
      variant="link"
      className="wipe-in shrink-0 whitespace-nowrap text-label text-brand-2"
    >
      Clear all
    </Button>
  )
}

export function FilterPanel(p: PanelProps) {
  const stagger = useStagger<HTMLElement>()
  const stuck = useStuck(stagger)
  const { winText } = windowCount(p)
  const { pinned, rows, optional, count, clearable } = splitFields(p)
  return (
    <section
      ref={stagger}
      role="group"
      aria-label="Filters"
      data-stuck={stuck || undefined}
      className="pin no-print mt-[18px]"
    >
      <LiveSummary p={p} winText={p.window ? winText : undefined} count={count} />
      <div
        key={p.loading ? 'wait' : 'ready'}
        className={cn('flex flex-wrap items-center gap-x-6 gap-y-3', p.loading && 'invisible')}
      >
        {p.window && <WindowControls p={p} />}
        {[...pinned, ...optional].map((f) => (
          <Control key={f.key} f={f} />
        ))}
        {clearable && <ClearAll onClear={p.onClear} />}
      </div>
      {rows.length > 0 && (
        <div
          key={p.loading ? 'wait-rows' : 'ready-rows'}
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
    </section>
  )
}
