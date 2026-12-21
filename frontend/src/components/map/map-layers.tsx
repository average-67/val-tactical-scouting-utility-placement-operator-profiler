import { useState } from 'react'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { MAPS, mapImage } from '@/lib/game/val-assets'
import {
  SHAPES,
  type DiffCell,
  type LayerCell,
  type ShapeKind,
  arrowEnd,
  differenceCells,
  roundsText,
  topCells,
  wallEnds,
} from '@/lib/map/shapes'
import { placeTags } from '@/lib/map/label-layout'
import { HeatLayer } from './heat-layer'

const GREY_UNDER = 8
const W = 100

export type LayerSpot = { id: string; u: number; v: number; count: number; total: number }
export type LayerArrow = { id: string; u: number; v: number; du: number; dv: number }
export type LayerShape = {
  id: string
  u: number
  v: number
  kind: ShapeKind
  du?: number
  dv?: number
}
export type LayerName = { u: number; v: number; callout: string }
export type LayerWindow = { label: string; cells: LayerCell[]; total: number }
export type LayerDifference = {
  them: LayerCell[]
  themTotal: number
  us: LayerCell[]
  usTotal: number
}

export type MapLayersProps = {
  map: string
  cells?: LayerCell[]
  total?: number
  windows?: LayerWindow[]
  spots?: LayerSpot[]
  arrows?: LayerArrow[]
  shapes?: LayerShape[]
  names?: LayerName[]
  difference?: LayerDifference
  unit?: string
  className?: string
}

const pct = (n: number) => n * W

function Shape({ s }: { s: LayerShape }) {
  const { form, size } = SHAPES[s.kind]
  const [x, y, r] = [pct(s.u), pct(s.v), pct(size)]
  const common = { className: 'stroke-foreground fill-none', strokeWidth: 0.5 }
  if (form === 'circle')
    return (
      <circle
        cx={x}
        cy={y}
        r={r}
        {...common}
        className="fill-chart-1/30 stroke-foreground"
        strokeWidth={0.5}
      />
    )
  if (form === 'ring') return <circle cx={x} cy={y} r={r} {...common} strokeDasharray="1.5 1" />
  if (form === 'line') {
    const [a, b] = wallEnds(s.u, s.v, s.du, s.dv)
    return (
      <line x1={pct(a.u)} y1={pct(a.v)} x2={pct(b.u)} y2={pct(b.v)} {...common} strokeWidth={1.2} />
    )
  }
  if (form === 'burst')
    return (
      <path
        d={`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}M${x - r * 0.7} ${y - r * 0.7}L${x + r * 0.7} ${y + r * 0.7}M${x - r * 0.7} ${y + r * 0.7}L${x + r * 0.7} ${y - r * 0.7}`}
        {...common}
      />
    )
  return (
    <path
      d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`}
      className={cn('stroke-foreground', s.kind === 'trap' ? 'fill-foreground' : 'fill-none')}
      strokeWidth={0.5}
    />
  )
}

function Scrubber({
  windows,
  win,
  onWin,
}: {
  windows: LayerWindow[]
  win: number
  onWin: (i: number) => void
}) {
  return (
    <div role="group" aria-label="Time window" className="mb-2 flex flex-wrap gap-1">
      {windows.map((w, i) => (
        <button
          key={w.label}
          type="button"
          aria-pressed={i === win}
          onClick={() => onWin(i)}
          className={cn(
            'rounded-md border px-2 py-1 text-label',
            i === win ? 'bg-raised text-foreground' : 'text-muted-foreground',
          )}
        >
          {w.label}
        </button>
      ))}
    </div>
  )
}

function Arrow({ a }: { a: LayerArrow }) {
  const e = arrowEnd(a.u, a.v, a.du, a.dv)
  const ang = Math.atan2(e.v - a.v, e.u - a.u)
  const [hx, hy] = [pct(e.u), pct(e.v)]
  const head = [-0.5, 0.5].map((k) => `${hx - 2 * Math.cos(ang + k)},${hy - 2 * Math.sin(ang + k)}`)
  return (
    <g className="stroke-foreground fill-none" strokeWidth={0.6}>
      <line x1={pct(a.u)} y1={pct(a.v)} x2={hx} y2={hy} />
      <polyline points={`${head[0]} ${hx},${hy} ${head[1]}`} />
    </g>
  )
}

export function MapLayers({
  map,
  cells = [],
  total = 0,
  windows,
  spots,
  arrows,
  shapes,
  names,
  difference,
  unit = 'rounds',
  className,
}: MapLayersProps) {
  const [win, setWin] = useState(0)
  const [hover, setHover] = useState<string>()
  const active = windows?.[win]
  const [shownCells, shownTotal] = active ? [active.cells, active.total] : [cells, total]
  const diff: DiffCell[] = difference
    ? differenceCells(difference.them, difference.themTotal, difference.us, difference.usTotal)
    : []
  const max = Math.max(1, ...shownCells.map((c) => c.count))
  const tags = names
    ? placeTags(
        names.map((n) => ({ u: n.u, v: n.v, text: n.callout })),
        [],
        W,
      )
    : []
  const top = topCells(diff.length ? diff : shownCells)
  const hoverText = (c: LayerCell) => roundsText(c.count, c.total ?? shownTotal, unit)
  const dtext = (c: DiffCell) =>
    `Them ${roundsText(c.them, difference!.themTotal, unit)}; us ${roundsText(c.us, difference!.usTotal, unit)}`
  const title = mapTitle(map)
  return (
    <figure className={cn('w-full max-w-[640px]', className)}>
      {windows && windows.length > 1 && <Scrubber windows={windows} win={win} onWin={setWin} />}
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-raised">
        {MAPS.has(map) ? (
          <img
            src={mapImage(map)}
            alt={`${title} minimap`}
            className="absolute inset-0 size-full opacity-60"
          />
        ) : (
          <span className="absolute bottom-2 left-3 text-caption text-faint">
            No minimap image for {title}
          </span>
        )}
        {shownCells.length > 0 && !difference && (
          <HeatLayer
            points={shownCells.map((c) => ({ u: c.u, v: c.v, w: c.count }))}
            max={max}
            radius={0.04}
          />
        )}
        <svg
          viewBox={`0 0 ${W} ${W}`}
          className="absolute inset-0 size-full"
          role="img"
          aria-label={`${title} map layers`}
        >
          {diff.map((c) => (
            <circle
              key={`d${c.u},${c.v}`}
              cx={pct(c.u)}
              cy={pct(c.v)}
              r={2.2}
              className={cn(c.side === 'them' ? 'fill-destructive' : 'fill-chart-2', 'opacity-60')}
              onPointerEnter={() => setHover(dtext(c))}
              onPointerLeave={() => setHover(undefined)}
            >
              <title>{dtext(c)}</title>
            </circle>
          ))}
          {!difference &&
            shownCells.map((c) => (
              <rect
                key={`c${c.u},${c.v}`}
                x={pct(c.u) - 2.5}
                y={pct(c.v) - 2.5}
                width={5}
                height={5}
                fill="transparent"
                onPointerEnter={() => setHover(hoverText(c))}
                onPointerLeave={() => setHover(undefined)}
              >
                <title>{hoverText(c)}</title>
              </rect>
            ))}
          {spots?.map((s) => (
            <g key={s.id} className={s.total < GREY_UNDER ? 'opacity-50' : undefined}>
              <circle
                cx={pct(s.u)}
                cy={pct(s.v)}
                r={1 + 2.5 * Math.sqrt(s.count / Math.max(1, s.total))}
                className="fill-brand-2 stroke-foreground"
                strokeWidth={0.3}
              />
              <text
                x={pct(s.u)}
                y={pct(s.v) - 3.5}
                textAnchor="middle"
                className="fill-foreground text-[2.6px]"
              >
                {roundsText(s.count, s.total, unit)}
              </text>
            </g>
          ))}
          {shapes?.map((s) => (
            <Shape key={s.id} s={s} />
          ))}
          {arrows?.map((a) => (
            <Arrow key={a.id} a={a} />
          ))}
          {tags.map((t) => (
            <text
              key={t.text}
              x={t.x}
              y={t.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-foreground text-[2.8px]"
            >
              {t.text}
            </text>
          ))}
        </svg>
        {hover && (
          <p className="pointer-events-none absolute left-2 top-2 rounded-md bg-background px-2 py-1 text-caption">
            {hover}
          </p>
        )}
      </div>
      <figcaption className="mt-2 text-caption text-muted-foreground">
        {arrows && <p>Cast from, direction only: where it landed is not in the data.</p>}
        {shapes && <p>Standard size, not measured.</p>}
        {difference && (
          <p>
            <span aria-hidden className="mr-1 inline-block size-2 rounded-full bg-destructive" />
            more common for them.{' '}
            <span aria-hidden className="mr-1 ml-2 inline-block size-2 rounded-full bg-chart-2" />
            more common for us.
          </p>
        )}
        {top.length > 0 && (
          <ol aria-label={`Top cells on ${title}`} className="mt-1 list-inside list-decimal">
            {top.map((c) => (
              <li key={`${c.u},${c.v}`}>
                {'side' in c
                  ? `Cell ${Math.round(c.u * W)},${Math.round(c.v * W)}: ${dtext(c as DiffCell)}`
                  : `Cell ${Math.round(c.u * W)},${Math.round(c.v * W)}: ${hoverText(c)}`}
              </li>
            ))}
          </ol>
        )}
      </figcaption>
    </figure>
  )
}
