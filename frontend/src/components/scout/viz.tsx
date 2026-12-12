import { useState, type ReactNode } from 'react'
import type { Rate } from '@/api/generated'
import { percent, solid } from '@/lib/rate'
import { cn } from '@/lib/utils'
import { RateText } from './rate'

// Heat fill tops out at 45% of the ink, so foreground text on it stays at 4.5:1 or better in both themes.
const HATCH = 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)'

/** The first-screen row of tiles: 2 columns on phones, all in one row from 1024. */
export function KpiStrip({ children }: { children: ReactNode }) {
  return <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-flow-col lg:auto-cols-fr">{children}</div>
}

/** Dashboard tile: label, the big value with its x/n, and an optional line against the league. */
export function Kpi({ label, rate, league, leaguePct, note, against = 'league' }: { label: ReactNode; rate: Rate; league?: Rate; leaguePct?: number; note?: ReactNode; against?: string }) {
  const lg = leaguePct ?? (league && solid(league) ? percent(league) : undefined)
  const delta = lg !== undefined && solid(rate) ? percent(rate) - Math.round(lg) : undefined
  const empty = rate.hidden || rate.n === 0
  return (
    <div className="rounded-lg border border-border bg-card shadow-1 p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {empty ? (
          <RateText rate={rate} />
        ) : (
          <>
            <span className={cn('text-kpi leading-none font-semibold', rate.thin && 'text-faint')}>{percent(rate)}%</span>
            <span className="xn">
              {rate.x}/{rate.n} {rate.unit}
            </span>
          </>
        )}
      </div>
      <div className="relative mt-2 h-1 rounded-[2px] bg-track">
        {!empty && <div className="bar-fill absolute inset-y-0 left-0 bg-chart-1" style={{ width: `${(100 * rate.x) / rate.n}%`, ...(rate.thin ? { background: HATCH } : {}) }} />}
        {lg !== undefined && <span className="absolute -top-1 h-3 w-0.5 bg-foreground" style={{ left: `${lg}%` }} title={`${against} ${Math.round(lg)}%`} />}
      </div>
      <div className="mt-2 text-label text-faint">
        {delta !== undefined ? (
          <>
            {/* sign and arrow carry the direction in one ink in both apps; zero has no arrow */}
            <span className="font-medium text-foreground">{delta === 0 ? 'Even' : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} pts`}</span>{' '}
            vs {against} {Math.round(lg!)}%
          </>
        ) : rate.thin && !empty ? (
          'Few games: no verdict'
        ) : (
          note
        )}
      </div>
    </div>
  )
}

/** Tile for a number that is not a share (gold, minutes, per game); `n` is its sample. */
export function KpiStat({ label, value, n, delta, note }: { label: string; value: ReactNode; n: ReactNode; delta?: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card shadow-1 p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-kpi leading-none font-semibold">{value}</span>
        <span className="xn">{n}</span>
      </div>
      <div className="mt-[18px] text-label text-faint">{delta ?? note}</div>
    </div>
  )
}

/** The page's answer: one headline at 32px, any further finding at body size under it; an optional dimmed image on the right third. */
export function VerdictBand({ items, empty, image, attn }: { attn?: string; items: { lead: string; rest?: ReactNode }[]; empty?: string; image?: ReactNode }) {
  return (
    <div data-attn={attn} className="relative mt-4 overflow-hidden rounded-lg border border-border bg-card shadow-1">
      {image}
      <div className="relative p-4 sm:p-6 md:max-w-[66%]">
        {items.length === 0 ? (
          <p className="max-w-[65ch] text-[22px] leading-7 sm:text-answer sm:leading-[38px] font-semibold">{empty ?? 'No clear pattern in this window.'}</p>
        ) : (
          <ol className="space-y-3">
            {items.map((v, i) => (
              <li key={v.lead} className="max-w-[65ch]">
                <div className={i === 0 ? 'text-[22px] leading-7 sm:text-answer sm:leading-[38px] font-semibold tracking-[-0.01em]' : 'font-semibold'}>{v.lead}</div>
                {v.rest && <div className="mt-1 text-muted-foreground">{v.rest}</div>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

/** Segmented buttons: aria-pressed, keyboard reachable, focus ring from the base outline. */
export function Segmented<T extends string>({ options, value, onChange, label, disabled, describedBy }: { options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; disabled?: boolean; describedBy?: string }) {
  return (
    <div role="group" aria-label={label} aria-describedby={disabled ? describedBy : undefined} className={cn('flex rounded-md border border-input p-0.5', disabled && 'opacity-60')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          disabled={disabled}
          className={cn('min-h-6 rounded-[4px] px-2.5 py-0.5 text-label', value === o.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground', disabled && 'cursor-not-allowed')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export type BarItem = { key: string; label: ReactNode; rate: Rate; league?: number; sub?: ReactNode }

/** Horizontal bars of shares; a tick marks the league on the same bar; thin bars are hatched, hidden ones are not drawn. */
export function BarRows({ items, tone = 'chart-1' }: { items: BarItem[]; tone?: 'chart-1' | 'chart-2' | 'chart-3' | 'side-1' | 'side-2' }) {
  return (
    // one grid for every row, so the bars line up whatever the width of each row's numbers
    <ul className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-x-3 gap-y-2.5 max-sm:grid-cols-[minmax(0,6.5rem)_1fr_auto]">
      {items.map((it) => {
        const empty = it.rate.hidden || it.rate.n === 0
        const w = empty ? 0 : (100 * it.rate.x) / it.rate.n
        return (
          <li key={it.key} className="col-span-3 grid grid-cols-subgrid items-center">
            <span className="flex min-w-0 items-center gap-2 leading-tight">{it.label}</span>
            <span
              className="relative block h-2 rounded-[2px] bg-track"
              title={empty ? undefined : `${percent(it.rate)}%, ${it.rate.x}/${it.rate.n} ${it.rate.unit}${it.rate.thin ? ', few games' : ''}${it.league !== undefined ? `, league ${Math.round(it.league)}%` : ''}`}
            >
              {!empty && <span className="bar-fill block h-full" style={{ width: `${w}%`, background: it.rate.thin ? HATCH : `var(--${tone})` }} />}
              {it.league !== undefined && <span className="absolute -top-0.5 h-3.5 w-0.5 bg-foreground" style={{ left: `${it.league}%` }} />}
            </span>
            <span className="min-w-[7.5rem] text-right">
              <RateText rate={it.rate} compact={false} />
              {it.sub}
            </span>
          </li>
        )
      })}
      {items.some((i) => i.league !== undefined) && (
        <li className="col-span-3 flex items-center gap-2 text-caption text-faint">
          <span className="h-3 w-0.5 bg-foreground" /> League
        </li>
      )}
    </ul>
  )
}

/** Rows of a table body: the first `limit` and a toggle for the rest. */
export function Limited<T>({ items, limit = 10, cols, children }: { items: T[]; limit?: number; cols: number; children: (item: T, i: number) => ReactNode }) {
  const [all, setAll] = useState(false)
  return (
    <>
      {(all ? items : items.slice(0, limit)).map(children)}
      {items.length > limit && (
        <tr>
          <td colSpan={cols} className="pt-2">
            <button type="button" className="text-label text-brand-2 underline-offset-2 hover:underline" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${items.length}`}
            </button>
          </td>
        </tr>
      )}
    </>
  )
}

/** Wide tables scroll inside their panel on narrow screens. */
export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>
}

/** Heatmap cell: shade by the rate, only when there are enough games; thin cells are hatched. */
export function HeatCell({ rate }: { rate: Rate }) {
  if (rate.hidden || rate.n === 0)
    return (
      <td className="p-0.5">
        <div className="grid h-10 place-items-center rounded-sm text-label text-faint" title={rate.hidden ? `too few ${rate.unit} to show` : 'none in this window'}>
          —
        </div>
      </td>
    )
  const p = percent(rate)
  return (
    <td className="p-0.5">
      <div
        className="grid h-10 place-items-center rounded-sm text-label text-foreground"
        style={
          rate.thin
            ? { background: 'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)' }
            : { background: `color-mix(in srgb, var(--chart-1) ${Math.max(8, Math.round(p * 0.45))}%, var(--card))` }
        }
        title={`${p}%, ${rate.x}/${rate.n} ${rate.unit}${rate.thin ? ', few games' : ''}`}
      >
        <span className="font-medium">{p}%</span>
        <span className="text-caption">
          {rate.x}/{rate.n}
        </span>
      </div>
    </td>
  )
}

export function HeatLegend() {
  return (
    <div className="mt-2 flex items-center gap-3 text-caption text-faint">
      <span>0%</span>
      <span className="h-2 w-28 rounded-[2px]" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--chart-1) 8%, var(--card)), color-mix(in srgb, var(--chart-1) 45%, var(--card)))' }} />
      <span>100%</span>
      <span className="ml-3 h-2 w-4 rounded-[2px]" style={{ background: 'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)' }} />
      <span>fewer than 8 games</span>
      <span className="ml-3">— none or hidden</span>
    </div>
  )
}

/** Them against the league on one measure: two bars on a shared scale, the sample on the right. */
export function CompareBars({ name, them, league, fmt, n, note }: { name: ReactNode; them: number; league: number; fmt: (v: number) => string; n: ReactNode; note?: ReactNode; }) {
  const max = Math.max(them, league, 1e-9)
  return (
    <li title={`Them ${fmt(them)}, league ${fmt(league)}`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">{n}</span>
      </div>
      {(
        [
          ['Them', them, 'var(--chart-1)'],
          ['League', league, 'var(--chart-3)'],
        ] as const
      ).map(([who, v, colour]) => (
        <div key={who} className="mt-1 grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-label">
          <span className="text-muted-foreground">{who}</span>
          <span className="block h-2 rounded-[2px] bg-track">
            <span className="bar-fill block h-full" style={{ width: `${(100 * v) / max}%`, background: colour }} />
          </span>
          <span className="text-right font-medium">{fmt(v)}</span>
        </div>
      ))}
      {note && <div className="mt-1 text-label text-faint">{note}</div>}
    </li>
  )
}
