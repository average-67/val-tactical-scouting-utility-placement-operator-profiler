import type { KeyboardEvent, ReactNode } from 'react'
import { mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { Seg } from '@/components/shared/layout'
import { AbilityIcon, CastIcon, WeaponImage } from '@/components/shared/icons'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapFloor, MAP_PANEL } from './map-floor'
import { ActiveTip } from './map-overlay'
import { markLabel, nextIndex, sideColour } from './mark-logic'
import { MAP_LIMIT, MapSide, type MapPoint, isLit, useMapView } from './use-map-view'

export type { MapPoint }

const SIDES: readonly (readonly [MapSide, string])[] = [
  [MapSide.both, 'Both sides'],
  [MapSide.attacker, SIDE_LABEL[MapSide.attacker]],
  [MapSide.defender, SIDE_LABEL[MapSide.defender]],
]

export type MapViewProps = {
  map: string
  points: MapPoint[]
  max?: number
  unit: string
  side?: MapSide
  onSide?: (s: MapSide) => void
  hover?: string
  lit?: string
  onHover?: (id?: string) => void
  selected?: string
  onSelect?: (id?: string) => void
  limit?: number
  // drawn under the marks, filling the frame: a MapArrows line from cast to landing
  layer?: ReactNode
  // the numbers are shown beside the map already: no tip over it
  quiet?: boolean
  // after the one caption line
  hint?: ReactNode
  className?: string
}

const markSize = (icon: boolean, k: number) => Math.round(icon ? 22 + 12 * k : 10 + 16 * k)

export function MapView({
  map,
  points,
  max,
  unit,
  side,
  onSide,
  hover,
  lit,
  onHover,
  selected,
  onSelect,
  limit = MAP_LIMIT,
  layer,
  hint,
  quiet,
  className,
}: MapViewProps) {
  const view = useMapView({ points, max, side, limit, hover, onHover, selected })
  const { drawn, ordered, active, hovered } = view
  const lighted = drawn.some((p) => isLit(p, lit))
  return (
    <div className={cn('w-full max-w-[640px]', className)}>
      {onSide && view.hasSides && (
        <div className="mb-3">
          <Seg label="Side" value={side ?? MapSide.both} options={SIDES} onChange={onSide} />
        </div>
      )}
      <div
        role="group"
        aria-label={`${mapTitle(map)} marks`}
        className={cn(
          'relative isolate aspect-square w-full overflow-hidden rounded-lg',
          MAP_PANEL,
        )}
        onClick={() => onSelect?.(undefined)}
      >
        <MapFloor map={map} />
        {layer}
        {ordered.map((p, index) => {
          const on = hovered === p.id || selected === p.id || isLit(p, lit)
          const gun = p.weapon && hasWeaponImage(p.weapon) ? p.weapon : undefined
          const icon = !!(p.ability || p.agent || gun)
          const d = markSize(icon, Math.sqrt(p.weight / view.top)) + (on ? 4 : 0)
          const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return
            if (e.key === 'Escape' && selected) {
              e.preventDefault()
              onSelect?.(undefined)
              return
            }
            const next = nextIndex(e.key, index, ordered.length)
            if (next === undefined) return
            view.focusMark(ordered[next].id)
            e.preventDefault()
          }
          return (
            <button
              key={p.id}
              ref={(el) => view.registerMark(p.id, el)}
              type="button"
              aria-label={markLabel(p, unit)}
              aria-pressed={selected === p.id}
              data-mark=""
              onKeyDown={onKey}
              onClick={(e) => {
                e.stopPropagation()
                onSelect?.(selected === p.id ? undefined : p.id)
              }}
              onMouseEnter={() => view.set(p.id)}
              onMouseLeave={() => view.set(undefined)}
              onFocus={() => view.set(p.id)}
              onBlur={() => view.set(undefined)}
              className={cn(
                'absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-xs border-2 border-background text-primary-foreground shadow-[2px_2px_0_0_rgb(var(--shadow-ink)/0.35)] transition-[width,height,opacity] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                on && 'z-10 outline-2 outline-foreground',
                (selected || lighted) && !on && 'opacity-40',
              )}
              style={{
                left: `${p.u * 100}%`,
                top: `${p.v * 100}%`,
                width: gun && !p.agent && !p.ability ? d * 1.7 : d,
                height: d,
                background: p.colour ?? (p.side ? sideColour(p.side) : 'var(--primary)'),
              }}
            >
              {p.agent && p.ability ? (
                <CastIcon agent={p.agent} ability={p.ability} size={d - 6} />
              ) : p.ability ? (
                <AbilityIcon ability={p.ability} size={d - 10} className="!bg-primary-foreground" />
              ) : p.agent ? (
                <AgentIcon name={p.agent} size={d - 6} />
              ) : gun ? (
                <WeaponImage weapon={gun} width={d * 1.7 - 8} className="bg-primary-foreground" />
              ) : null}
            </button>
          )
        })}
        {active && !quiet && (
          <ActiveTip
            point={active}
            unit={unit}
            pinnable={!!onSelect}
            pinned={selected === active.id}
          />
        )}
      </div>
      <p className="mt-2 text-caption text-faint">
        {view.all > drawn.length
          ? `Top ${drawn.length} of ${view.all} places`
          : `${drawn.length} ${drawn.length === 1 ? 'place' : 'places'}`}
        , bigger mark = more {unit}. Hover or focus for numbers{onSelect ? ', click to pin' : ''}.
        {hint}
      </p>
    </div>
  )
}
