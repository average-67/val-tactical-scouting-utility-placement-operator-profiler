import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type FilterOption = { value: string; label: string; count?: number; icon?: ReactNode }
export type FilterGroup = {
  key: string
  label: string
  /** Selected value; undefined is "all". */
  value?: string
  options: FilterOption[]
  /** Text of the "all" choice. */
  all?: string
  /** Say that the filter only narrows rows already on the page. */
  client?: boolean
}

const unit = (n?: number) => (n === undefined ? '' : ` (${n})`)

/**
 * One bar of filters under the page head. A group of up to four options is a row of segmented buttons,
 * longer ones a select; counts (games, rounds) sit next to each option. Same props as the LoL app's bar.
 */
export function FilterBar({ groups, onChange, className }: { groups: FilterGroup[]; onChange: (key: string, value?: string) => void; className?: string }) {
  const clientOn = groups.some((g) => g.client && g.value)
  return (
    <div className={cn('mt-4 flex flex-wrap items-center gap-x-5 gap-y-2', className)} role="group" aria-label="Filters">
      {groups.map((g) => (
        <div key={g.key} className="flex items-center gap-2 text-label text-muted-foreground">
          <span id={`f-${g.key}`}>{g.label}</span>
          {g.options.length <= 4 ? (
            <div className="flex gap-1" role="group" aria-labelledby={`f-${g.key}`}>
              {[{ value: '', label: g.all ?? 'All' }, ...g.options].map((o) => {
                const on = (g.value ?? '') === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(g.key, o.value || undefined)}
                    className={cn(
                      'flex items-center gap-1.5 rounded-md border border-input px-2.5 py-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
                      on && 'border-primary bg-accent-tint text-foreground',
                    )}
                  >
                    {'icon' in o && o.icon}
                    {o.label}
                    {'count' in o && o.count !== undefined && <span className="xn">{o.count}</span>}
                  </button>
                )
              })}
            </div>
          ) : (
            <select
              aria-labelledby={`f-${g.key}`}
              className={cn('rounded-md border border-input bg-background px-2 py-1 text-foreground', g.value && 'border-primary bg-accent-tint')}
              value={g.value ?? ''}
              onChange={(e) => onChange(g.key, e.target.value || undefined)}
            >
              <option value="">{g.all ?? 'All'}</option>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                  {unit(o.count)}
                </option>
              ))}
            </select>
          )}
        </div>
      ))}
      {clientOn && <span className="text-caption text-faint">Filtered on this page</span>}
    </div>
  )
}
