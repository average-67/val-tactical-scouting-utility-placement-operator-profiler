import type { KeyboardEvent, ReactNode } from 'react'
import { mapTitle } from '@/lib/text/format'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { AbilityIcon, CastIcon, GunFace, WeaponImage } from '@/components/shared/icons'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapFloor, MapNames, MAP_PANEL, PLATE } from './map-floor'
import { ActiveTip } from './map-overlay'
import { markBox, markLabel, nextIndex, sideColour } from './mark-logic'
import { MAP_LIMIT, MapSide, type MapPoint, isLit, useMapView } from './use-map-view'

export type { MapPoint }

type MapViewProps = {
  map: string
  points: MapPoint[]
  max?: number
  unit: string
  side?: MapSide
  hover?: string
  lit?: string
  onHover?: (id?: string) => void
  selected?: string
  onSelect?: (id?: string) => void
  limit?: number
  layer?: ReactNode
  quiet?: boolean
  counts?: Map<string, string>
  className?: string
}

const markProps = (pressed?: boolean) =>
  pressed === undefined
    ? ({ role: 'img', tabIndex: 0 } as const)
    : ({ type: 'button', 'aria-pressed': pressed } as const)

export function MapView({
  map,
  points,
  max,
  unit,
  side,
  hover,
  lit,
  onHover,
  selected,
  onSelect,
  limit = MAP_LIMIT,
  layer,
  counts,
  quiet,
  className,
}: MapViewProps) {
  const view = useMapView({ points, max, side, limit, hover, onHover, selected })
  const { drawn, ordered, active, hovered, names } = view
  const lighted = drawn.some((p) => isLit(p, lit))
  const Mark = (onSelect ? 'button' : 'span') as 'button'
  return (
    <div className={cn('w-full max-w-[640px]', className)}>
      <div
        ref={view.box}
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
        <MapNames map={map} counts={counts} taken={view.taken} width={view.width || undefined} />
        {ordered.map((p, index) => {
          const on = hovered === p.id || selected === p.id || isLit(p, lit)
          const gun = p.weapon && hasWeaponImage(p.weapon) ? p.weapon : undefined
          const { w, h } = markBox(p, view.top)
          const grow = on ? 4 : 0
          const d = h + grow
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
            <Mark
              key={p.id}
              ref={(el) => view.registerMark(p.id, el)}
              {...markProps(onSelect && selected === p.id)}
              aria-label={markLabel(p, unit)}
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
                'absolute grid -translate-x-1/2 -translate-y-1/2 *:pointer-events-none place-items-center rounded-sm border-2 border-background text-primary-foreground shadow-[0_2px_6px_rgb(var(--shadow-ink)/0.5)] glide soft-in focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                on && 'z-10 outline-2 outline-foreground',
                (selected || lighted) && !on && 'opacity-40',
              )}
              style={{
                left: `${p.u * 100}%`,
                top: `${p.v * 100}%`,
                width: w + grow,
                height: d,
                background: p.colour ?? (p.side ? sideColour(p.side) : 'var(--primary)'),
              }}
            >
              {p.agent && p.ability ? (
                <CastIcon agent={p.agent} ability={p.ability} size={d - 6} />
              ) : p.agent && gun ? (
                <GunFace agent={p.agent} weapon={gun} size={d - 6} />
              ) : p.ability ? (
                <AbilityIcon ability={p.ability} size={d - 10} className="!bg-primary-foreground" />
              ) : p.agent ? (
                <AgentIcon name={p.agent} size={d - 6} />
              ) : gun ? (
                <WeaponImage weapon={gun} width={w + grow - 8} className="bg-primary-foreground" />
              ) : null}
              {p.tag && (on || (names.has(p.id) && !hovered)) && (
                <span
                  aria-hidden
                  className={cn(
                    PLATE,
                    'pointer-events-none absolute top-full left-1/2 mt-0.5 -translate-x-1/2 font-medium text-foreground max-sm:hidden',
                  )}
                >
                  {p.tag}
                </span>
              )}
            </Mark>
          )
        })}
        {active && (
          <div className={cn(quiet && '@3xl:hidden')}>
            <ActiveTip
              point={active}
              unit={unit}
              pinnable={!!onSelect}
              pinned={selected === active.id}
            />
          </div>
        )}
      </div>
    </div>
  )
}
