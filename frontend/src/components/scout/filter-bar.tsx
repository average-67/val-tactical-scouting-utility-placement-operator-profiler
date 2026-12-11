import { useState } from 'react'
import { cn } from '@/lib/utils'

export type FilterOption = { value: string; label: string; count?: number }
/** One control: a select, or segmented buttons when `segmented`; `value` undefined means "any". */
export type FilterField = {
  key: string
  label: string
  options: FilterOption[]
  value: string | undefined
  onChange: (value: string | undefined) => void
  any: string
  segmented?: boolean
}

const text = (o: FilterOption) => (o.count === undefined ? o.label : `${o.label} (${o.count})`)

/** Filters under the page head: every control shows how many games or rows sit behind each option. */
export function FilterBar({ fields, note, onReset }: { fields: FilterField[]; note?: string; onReset?: () => void }) {
  const active = fields.some((f) => f.value !== undefined)
  const [open, setOpen] = useState(false)
  return (
    <div role="group" aria-label="Filters" className="mt-4 rounded-lg border border-border bg-card px-3 py-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-label font-medium sm:hidden">
        Filters{active ? ' (on)' : ''} {open ? '▴' : '▾'}
      </button>
      <div className={cn('flex-wrap items-center gap-x-4 gap-y-2 max-sm:mt-2 sm:flex', open ? 'flex' : 'hidden')}>
        {fields.map((f) => (
          <div key={f.key} className="flex items-center gap-2 text-label text-muted-foreground">
            <span id={`flt-${f.key}`}>{f.label}</span>
            {f.segmented ? (
              <div role="group" aria-labelledby={`flt-${f.key}`} className="flex rounded-md border border-input p-0.5">
                {[{ value: '', label: f.any }, ...f.options].map((o) => {
                  const on = (f.value ?? '') === o.value
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => f.onChange(o.value || undefined)}
                      className={cn('rounded-[4px] px-2 py-0.5 text-label', on ? 'bg-primary text-primary-foreground' : 'hover:text-foreground')}
                    >
                      {'label' in o && 'count' in o ? text(o as FilterOption) : o.label}
                    </button>
                  )
                })}
              </div>
            ) : (
              <select
                aria-labelledby={`flt-${f.key}`}
                className="max-w-[14rem] rounded-md border border-input bg-background px-2 py-1 text-foreground"
                value={f.value ?? ''}
                onChange={(e) => f.onChange(e.target.value || undefined)}
              >
                <option value="">{f.any}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {text(o)}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
        {note && <span className="text-label text-faint">{note}</span>}
        {active && onReset && (
          <button type="button" onClick={onReset} className="ml-auto text-label text-brand-2 hover:underline">
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
