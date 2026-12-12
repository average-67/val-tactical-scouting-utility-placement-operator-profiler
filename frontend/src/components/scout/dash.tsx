import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Rate, Unit } from '@/api/generated'
import { percent } from '@/lib/rate'
import { ABILITIES, ROLE_NAME, roleOf } from '@/lib/val-assets'
import { abilityTitle } from '@/lib/layer'
import { cn } from '@/lib/utils'
import { RateText } from './rate'
import { useReveal } from './reveal'

/** A rate built from sums of other rates; the privacy floor was applied to the parts. */
export const sumRate = (parts: Rate[], unit: Unit): Rate => {
  const [x, n] = parts.filter((p) => !p.hidden).reduce(([a, b], p) => [a + p.x, b + p.n], [0, 0])
  return { x, n, unit, hidden: false, low: null, high: null, thin: n < 8 }
}

export type Line = { lead: string; rest: ReactNode }

/**
 * The page's answer: the coach question, 1 to 3 verdicts in words with their numbers, and an optional image
 * on the right, at most a third of the width and dimmed so it never pulls the eye from the text.
 */
export function Verdict({ question, lines, empty, image, compact }: { question: string; lines: Line[]; empty: string; image?: ReactNode; compact?: boolean }) {
  return (
    <section {...useReveal()} data-attn="verdict" className={cn('relative mt-4 overflow-hidden rounded-lg border border-border bg-card shadow-1', compact ? 'px-5 py-4' : 'p-6')}>
      {image && !compact && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 items-center justify-end opacity-35 sm:flex"
          style={{ maskImage: 'linear-gradient(90deg, transparent, black 60%)', WebkitMaskImage: 'linear-gradient(90deg, transparent, black 60%)' }}
        >
          {image}
        </div>
      )}
      <p className="relative text-label font-medium text-brand">{question}</p>
      {lines.length === 0 ? (
        <p className="relative mt-3 text-section text-muted-foreground">{empty}</p>
      ) : (
        <ol className={cn('relative mt-3 space-y-3', compact ? cn('grid gap-x-8 space-y-0', lines.length > 2 ? 'md:grid-cols-3' : lines.length > 1 ? 'md:grid-cols-2' : '') : 'max-w-[62%] max-sm:max-w-none')}>
          {lines.slice(0, 3).map((l, i) => (
            <li key={l.lead}>
              <div className={cn('font-semibold', i === 0 && 'rv-head', i === 0 ? (compact ? 'text-page' : 'text-[22px] leading-7 tracking-[-0.01em] sm:text-answer') : 'text-section')}>{l.lead}</div>
              <div className="mt-0.5 text-muted-foreground">{l.rest}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export const KpiStrip = ({ children }: { children: ReactNode }) => <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">{children}</div>

export const Grid2 = ({ children }: { children: ReactNode }) => <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">{children}</div>

/** A visual panel: the question as title, one line of basis under it. */
export function Block({ title, sub, children, className }: { title: string; sub?: string; children: ReactNode; className?: string }) {
  return (
    <section {...useReveal()} className={cn('min-w-0 rounded-lg border border-border bg-card shadow-1 p-5', className)}>
      <h2 className="text-section font-semibold">{title}</h2>
      {sub && <p className="mt-0.5 text-label text-faint">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export const Note = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground">{children}</p>

/** Segmented toggle, keyboard reachable, pressed state in the accent. */
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'rounded-md border border-input px-3 py-1 text-label text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
            value === v && 'border-primary bg-accent-tint text-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** The first `limit` items, with a toggle for the rest. */
export function useTop<T>(items: T[], limit = 10) {
  const [all, setAll] = useState(false)
  return {
    rows: all ? items : items.slice(0, limit),
    toggle:
      items.length > limit ? (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 text-label text-accent-text hover:underline">
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      ) : null,
  }
}

export const SideDot = ({ side }: { side: string }) => (
  <span className={cn('size-2 shrink-0 rounded-full', side === 'attacker' ? 'bg-side-1' : 'bg-side-2')} />
)

/** A monochrome catalog image drawn in a token colour, so it reads on any theme. */
function Glyph({ src, w, h, label, className }: { src: string; w: number; h: number; label: string; className?: string }) {
  const m = `url("${src}")`
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn('inline-block shrink-0 bg-foreground', className)}
      style={{ width: w, height: h, maskImage: m, WebkitMaskImage: m, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }}
    />
  )
}

export function AbilityIcon({ ability, size = 22, className }: { ability: string; size?: number; className?: string }) {
  const name = abilityTitle(ability)
  return ABILITIES.has(ability) ? (
    <Glyph src={`/val/ability/${ability}.webp`} w={size} h={size} label={name} className={cn('bg-muted-foreground', className)} />
  ) : (
    <span title={name} className="inline-grid shrink-0 place-items-center rounded-sm bg-secondary text-caption text-muted-foreground" style={{ width: size, height: size }}>
      {name[0]}
    </span>
  )
}

export function RoleIcon({ agent, size = 18, className }: { agent: string; size?: number; className?: string }) {
  const r = roleOf(agent)
  return r ? <Glyph src={`/val/role-${r}.webp`} w={size} h={size} label={ROLE_NAME[r]} className={cn('bg-muted-foreground', className)} /> : null
}

export const RoleGlyph = ({ role, size = 18 }: { role: keyof typeof ROLE_NAME; size?: number }) => (
  <Glyph src={`/val/role-${role}.webp`} w={size} h={size} label={ROLE_NAME[role]} className="bg-muted-foreground" />
)

/** Height per 512 px of width of each weapon image in public/val. */
const WEAPON_H = { operator: 104, outlaw: 109, marshal: 89, odin: 139 } as const

export const WeaponImage = ({ weapon = 'operator', width = 260, className }: { weapon?: keyof typeof WEAPON_H; width?: number; className?: string }) => (
  <Glyph src={`/val/${weapon}.webp`} w={width} h={Math.round((width * WEAPON_H[weapon]) / 512)} label={weapon.replace(/^./, (c) => c.toUpperCase())} className={cn('bg-foreground', className)} />
)

export const OperatorImage = (p: { width?: number; className?: string }) => <WeaponImage {...p} />

export type BarItem = { key: string; label: ReactNode; icon?: ReactNode; rate: Rate; ref?: Rate | number; refLabel?: string; hint?: string }

/**
 * Horizontal bar list: icon, name, a bar for the share, a tick for the league (or 50%), then value with x/n.
 * Thin rates are hatched and dimmed; hidden rates are not drawn. `hl` and `onHover` link rows to other panels.
 */
export function BarList({ items, hl, onHover, onPick, refName = 'league' }: { items: BarItem[]; hl?: string; onHover?: (k?: string) => void; onPick?: (k: string) => void; refName?: string }) {
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const r = it.rate
        const live = !r.hidden && r.n > 0
        const w = live ? (100 * r.x) / r.n : 0
        const tick = typeof it.ref === 'number' ? it.ref : it.ref && !it.ref.hidden && it.ref.n > 0 ? (100 * it.ref.x) / it.ref.n : undefined
        const tip = `${it.hint ?? ''}${live ? `${percent(r)}% · ${r.x}/${r.n} ${r.unit}${r.thin ? ' · few games' : ''}` : 'not enough games to show'}${
          tick !== undefined ? ` · ${refName} ${Math.round(tick)}%` : ''
        }`
        return (
          <li
            key={it.key}
            onMouseEnter={() => onHover?.(it.key)}
            onMouseLeave={() => onHover?.(undefined)}
            onClick={onPick && (() => onPick(it.key))}
            onKeyDown={onPick && ((e) => (e.key === 'Enter' || e.key === ' ') && onPick(it.key))}
            tabIndex={onPick ? 0 : undefined}
            className={cn(onPick && 'cursor-pointer focus-visible:outline-2 focus-visible:outline-ring', 'grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 py-1 max-sm:grid-cols-[minmax(0,6rem)_1fr_6.5rem]', hl === it.key && 'bg-accent-tint')}
            title={tip}
          >
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="relative h-2 rounded-[2px] bg-track">
              {live && (
                <span
                  className="bar-fill absolute inset-y-0 left-0 block rounded-[2px] bg-chart-3"
                  style={{
                    width: `${w}%`,
                    ...(r.thin ? { background: 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)', opacity: 0.7 } : {}),
                  }}
                />
              )}
              {tick !== undefined && <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${tick}%` }} />}
            </span>
            <RateText rate={r} compact className="text-right" />
          </li>
        )
      })}
    </ul>
  )
}

export const RefLegend = ({ name = 'the league' }: { name?: string }) => (
  <p className="mt-3 flex items-center gap-2 text-caption text-faint">
    <span aria-hidden className="inline-block h-3 w-0.5 bg-foreground" /> tick: {name}
    <span aria-hidden className="ml-3 inline-block h-2 w-4 rounded-[2px]" style={{ background: 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)' }} /> hatched: fewer than 8
  </p>
)

export type PairItem = { key: string; label: ReactNode; icon?: ReactNode; a: Rate; b: Rate }

/** Two bars per row, one per team: the first in the red chart colour, the second in the teal one. */
export function PairBars({ items, names }: { items: PairItem[]; names: [string, string] }) {
  const bar = (r: Rate, cls: string) => {
    const live = !r.hidden && r.n > 0
    return (
      <span className="relative block h-2 rounded-[2px] bg-track">
        {live && (
          <span
            className={cn('bar-fill absolute inset-y-0 left-0 block rounded-[2px]', cls)}
            style={{ width: `${(100 * r.x) / r.n}%`, ...(r.thin ? { opacity: 0.55 } : {}) }}
          />
        )}
      </span>
    )
  }
  return (
    <>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.key} className="grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 px-1.5 max-sm:grid-cols-[minmax(0,6rem)_1fr_6.5rem]">
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="space-y-1">
              {bar(it.a, 'bg-chart-1')}
              {bar(it.b, 'bg-chart-2')}
            </span>
            <span className="space-y-0.5 text-right">
              <RateText rate={it.a} compact className="block" />
              <RateText rate={it.b} compact className="block" />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap items-center gap-3 text-caption text-faint">
        <span><span aria-hidden className="mr-1 inline-block size-2 bg-chart-1" />{names[0]}</span>
        <span><span aria-hidden className="mr-1 inline-block size-2 bg-chart-2" />{names[1]}</span>
        <span>dimmed: fewer than 8</span>
      </p>
    </>
  )
}
