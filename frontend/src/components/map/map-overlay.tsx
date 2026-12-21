import { isSmall, percentText } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'
import { AbilityIcon } from '@/components/shared/icons'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapTip } from './map-zoom'
import { MapMode, type MapPoint, type MapViewState, isLit } from './use-map-view'

type Screen = { fx: number; fy: number }

type CellRingProps = { at: Screen; grid: number; scale: number }

export function CellRing({ at, grid, scale }: CellRingProps) {
  const cell = `${(100 / grid) * scale}%`
  return (
    <span
      aria-hidden
      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-foreground"
      style={{ left: `${at.fx * 100}%`, top: `${at.fy * 100}%`, width: cell, height: cell }}
    />
  )
}

type ActiveTipProps = {
  point: MapPoint
  at: Screen
  unit: string
  pinnable: boolean
  pinned: boolean
}

export function ActiveTip({ point: p, at, unit, pinnable, pinned }: ActiveTipProps) {
  return (
    <MapTip fx={at.fx} fy={at.fy}>
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        {p.agent && <AgentIcon name={p.agent} size={18} />}
        {p.ability && <AbilityIcon ability={p.ability} size={16} />}
        <span>{p.label}</span>
      </div>
      <div className="mt-1 text-muted-foreground">
        {p.rate ? (
          <>
            <span className="font-medium text-foreground">{percentText(p.rate)}</span>{' '}
            <span className="xn">
              {p.rate.count} of {p.rate.total} {unit}
            </span>
            {isSmall(p.rate) && ', few games'}
          </>
        ) : (
          <span className="xn">
            {p.weight}
            {p.of ? `/${p.of}` : ''} {unit}
          </span>
        )}
        {p.side && <span>, {sideWord(p.side)}</span>}
      </div>
      {p.tip}
      {pinnable && (
        <div className="mt-1 text-caption text-faint">
          {pinned ? 'Pinned: click to unpin' : 'Click to pin'}
        </div>
      )}
    </MapTip>
  )
}

type MapOverlayProps = {
  view: MapViewState
  lit?: string
  grid: number
  unit: string
  selected?: string
  pinnable: boolean
}

export function MapOverlay({ view, lit, grid, unit, selected, pinnable }: MapOverlayProps) {
  const { zoom, mode, shown, active, tags } = view
  const scale = zoom.view.s
  const heat = mode === MapMode.heat
  return (
    <>
      {tags.map((t) => (
        <span
          key={t.text + t.x}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-sm bg-background/80 px-1 text-[length:calc(12px*var(--fs,1))] leading-4 font-medium whitespace-nowrap text-foreground xn"
          style={{ left: t.x, top: t.y }}
        >
          {t.text}
        </span>
      ))}
      {heat &&
        lit &&
        shown
          .filter((p) => isLit(p, lit))
          .map((p) => (
            <CellRing key={p.id} at={zoom.toScreen(p.u, p.v)} grid={grid} scale={scale} />
          ))}
      {heat && active && (
        <CellRing at={zoom.toScreen(active.u, active.v)} grid={grid} scale={scale} />
      )}
      {active && (
        <ActiveTip
          point={active}
          at={zoom.toScreen(active.u, active.v)}
          unit={unit}
          pinnable={pinnable}
          pinned={selected === active.id}
        />
      )}
    </>
  )
}
