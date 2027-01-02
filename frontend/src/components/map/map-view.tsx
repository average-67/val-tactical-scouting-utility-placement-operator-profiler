import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react'
import { rem } from '@/lib/app/grow'
import { mapTitle } from '@/lib/text/format'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { AbilityIcon, CastIcon, GunFace, WeaponImage } from '@/components/shared/pictures/icons'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { MapFloor, MapNames, MAP_PANEL, PLATE } from './map-floor'
import { ActiveTip } from './map-overlay'
import { markBox, markLabel, nextIndex, sideColour } from './mark-logic'
import { useZoomPan, ZoomBar } from './zoom-pan'
import { areaView, sameView, WHOLE_VIEW } from '@/lib/map/zoom'
import { mapAreas } from '@/lib/game/callouts'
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
  under?: ReactNode
  quiet?: boolean
  counts?: Map<string, string>
  className?: string
}

const markProps = (pressed?: boolean) =>
  pressed === undefined
    ? ({ role: 'img', tabIndex: 0 } as const)
    : ({ type: 'button', 'aria-pressed': pressed } as const)

type MarkPictureProps = { point: MapPoint; size: number; width: number }

function MarkPicture({ point: p, size, width }: MarkPictureProps) {
  const gun = p.weapon && hasWeaponImage(p.weapon) ? p.weapon : undefined
  if (p.agent && p.ability) return <CastIcon agent={p.agent} ability={p.ability} size={size - 6} />
  if (p.agent && gun) return <GunFace agent={p.agent} weapon={gun} size={size - 6} />
  if (p.ability)
    return <AbilityIcon ability={p.ability} size={size - 10} className="!bg-primary-foreground" />
  if (p.agent) return <AgentIcon name={p.agent} size={size - 6} />
  if (gun) return <WeaponImage weapon={gun} width={width - 8} className="bg-primary-foreground" />
  return null
}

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
  under,
  counts,
  quiet,
  className,
}: MapViewProps) {
  const view = useMapView({ points, max, side, limit, hover, onHover, selected })
  const { drawn, ordered, active, hovered, names } = view
  const frame = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(WHOLE_VIEW)
  const gestures = useZoomPan(frame, zoom.s > 1, setZoom)
  const areas = mapAreas(map)
  const settled = [WHOLE_VIEW, ...areas.map(areaView)].some((v) => sameView(v, zoom))
  const lighted = drawn.some((p) => isLit(p, lit))
  const Mark = (onSelect ? 'button' : 'span') as 'button'
  const close = () => {
    view.set(undefined)
    onSelect?.(undefined)
  }
  return (
    <div className={cn('w-full max-w-(--map)', className)}>
      <div
        ref={frame}
        {...gestures}
        role="group"
        aria-label={`${mapTitle(map)} marks`}
        className={cn(
          'marks relative isolate aspect-square w-full overflow-hidden rounded-lg',
          MAP_PANEL,
        )}
        onClick={() => onSelect?.(undefined)}
      >
        <div
          ref={view.box}
          className={cn(
            'absolute print:inset-0! print:size-full!',
            settled && 'motion-safe:transition-[width,height,left,top] motion-safe:duration-250',
          )}
          style={{
            width: `${100 * zoom.s}%`,
            height: `${100 * zoom.s}%`,
            left: `${100 * zoom.tx}%`,
            top: `${100 * zoom.ty}%`,
          }}
        >
          <MapFloor map={map} />
          {layer}
          <MapNames map={map} counts={counts} taken={view.taken} width={view.width || undefined} />
          {ordered.map((p, index) => {
            const on = hovered === p.id || selected === p.id || isLit(p, lit)
            const { w, h } = markBox(p, view.top)
            const grow = on ? 4 : 0
            const d = h + grow
            const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
              if (e.altKey || e.ctrlKey || e.metaKey) return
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
                  'absolute grid -translate-x-1/2 -translate-y-1/2 *:pointer-events-none place-items-center rounded-sm border-[0.125rem] border-background text-primary-foreground shadow-[0_2px_6px_rgb(var(--shadow-ink)/0.5)] glide soft-in focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  on && 'z-10 outline-2 outline-foreground',
                  (selected || lighted) && !on && 'opacity-40',
                )}
                style={{
                  left: `${p.u * 100}%`,
                  top: `${p.v * 100}%`,
                  width: rem(w + grow),
                  height: rem(d),
                  background: p.colour ?? (p.side ? sideColour(p.side) : 'var(--primary)'),
                }}
              >
                <MarkPicture point={p} size={d} width={w + grow} />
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
        </div>
        {active && (
          <div className={cn(quiet && '@3xl:hidden')}>
            <ActiveTip
              point={active}
              at={{ fx: active.u * zoom.s + zoom.tx, fy: active.v * zoom.s + zoom.ty }}
              unit={unit}
              pinnable={!!onSelect}
              pinned={selected === active.id}
              onClose={close}
            />
          </div>
        )}
      </div>
      <ZoomBar areas={areas} view={zoom} set={setZoom} />
      {under}
    </div>
  )
}
