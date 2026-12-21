import type { SightLine } from '@/api/generated'
import { agentImage, AGENTS } from '@/lib/game/val-assets'
import { cellToUv } from '@/lib/map/layer'
import { capitalise, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { sideColour } from './mark-logic'

export const sightId = (s: SightLine) => `${s.side}|${s.cell}`

const RINGS = [0.25, 0.5, 0.75, 1]
const APEX = 2.6 // radius of the holder's agent badge, in map hundredths

const at = (u: number, v: number, deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return { x: u + r * Math.cos(a), y: v + r * Math.sin(a) }
}

// a wedge from the apex out to radius r, `spread` degrees each side of `bearing`
function wedge(u: number, v: number, bearing: number, spread: number, r: number) {
  const a = at(u, v, bearing - spread, r)
  const b = at(u, v, bearing + spread, r)
  return `M${u} ${v} L${a.x} ${a.y} A${r} ${r} 0 0 1 ${b.x} ${b.y} Z`
}

function arc(u: number, v: number, bearing: number, spread: number, r: number) {
  const a = at(u, v, bearing - spread, r)
  const b = at(u, v, bearing + spread, r)
  return `M${a.x} ${a.y} A${r} ${r} 0 0 1 ${b.x} ${b.y}`
}

const title = (s: SightLine, gun: string) =>
  `${s.agent ? `${capitalise(s.agent)}, ` : ''}${sideWord(s.side)}: ${s.kills.count} of ${s.kills.total} ${gun} kills from this spot, ${s.series} series`

type ConeProps = {
  s: SightLine
  grid: number
  gun: string
  on: boolean
  dim: boolean
  onPick: (id: string) => void
  onHover: (id?: string) => void
}

function Cone({ s, grid, gun, on, dim, onPick, onHover }: ConeProps) {
  const { u: cu, v: cv } = cellToUv(s.cell, grid)
  const [u, v, r] = [cu * 100, cv * 100, Math.max(8, s.reach * 100)]
  const id = sightId(s)
  const grad = `sight-${id.replace(/\W/g, '-')}`
  const colour = sideColour(s.side)
  const pick = () => onPick(id)
  return (
    <g
      className="pointer-events-auto cursor-pointer outline-none"
      style={{ opacity: dim ? 0.25 : 1, transition: 'opacity 160ms ease' }}
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={title(s, gun)}
      onClick={(e) => {
        e.stopPropagation()
        pick()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          pick()
        }
      }}
      onPointerEnter={() => onHover(id)}
      onPointerLeave={() => onHover(undefined)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(undefined)}
    >
      <title>{title(s, gun)}</title>
      <defs>
        <radialGradient id={grad} cx={u} cy={v} r={r} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={colour} stopOpacity={on ? 0.75 : 0.55} />
          <stop offset="0.7" stopColor={colour} stopOpacity={on ? 0.3 : 0.18} />
          <stop offset="1" stopColor={colour} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={wedge(u, v, s.bearing, s.spread, r)} fill={`url(#${grad})`} />
      {/* range rings, like a scope's reticle: a quarter of the reach apart */}
      {RINGS.map((k) => (
        <path
          key={k}
          d={arc(u, v, s.bearing, s.spread, r * k)}
          fill="none"
          stroke={colour}
          strokeOpacity={k === 1 ? 0.7 : 0.35}
          strokeWidth={k === 1 ? 0.45 : 0.25}
          strokeDasharray={k === 1 ? undefined : '0.8 0.8'}
        />
      ))}
      {[-s.spread, s.spread].map((d) => {
        const e = at(u, v, s.bearing + d, r)
        return (
          <line
            key={d}
            x1={u}
            y1={v}
            x2={e.x}
            y2={e.y}
            stroke={colour}
            strokeOpacity={0.6}
            strokeWidth={0.3}
          />
        )
      })}
      {(() => {
        const e = at(u, v, s.bearing, r)
        return (
          <line
            x1={u}
            y1={v}
            x2={e.x}
            y2={e.y}
            className="stroke-foreground"
            strokeOpacity={on ? 0.9 : 0.5}
            strokeWidth={0.35}
            strokeDasharray="1.2 0.9"
          />
        )
      })()}
      <circle cx={u} cy={v} r={APEX + 0.5} fill={colour} />
      {AGENTS.has(s.agent) ? (
        <>
          <clipPath id={`${grad}-clip`}>
            <circle cx={u} cy={v} r={APEX} />
          </clipPath>
          <circle cx={u} cy={v} r={APEX} className="fill-background" />
          <image
            href={agentImage(s.agent)}
            x={u - APEX}
            y={v - APEX}
            width={APEX * 2}
            height={APEX * 2}
            clipPath={`url(#${grad}-clip)`}
          />
        </>
      ) : (
        <circle cx={u} cy={v} r={APEX * 0.5} className="fill-background" />
      )}
      {on && (
        <text
          x={u}
          y={v + APEX + 3.4}
          textAnchor="middle"
          className="fill-foreground stroke-background text-[2.6px] font-medium [paint-order:stroke]"
          strokeWidth={0.6}
        >
          {s.kills.count}/{s.kills.total} kills
        </text>
      )}
    </g>
  )
}

type SightConesProps = {
  lines: SightLine[]
  grid: number
  gun: string
  active?: string
  onPick: (id?: string) => void
  onHover: (id?: string) => void
}

// Where the holder looks from each spot: a cone along the line of fire of its kills, the
// holder's agent at the apex. Largest first, so small cones sit on top.
export function SightCones({ lines, grid, gun, active, onPick, onHover }: SightConesProps) {
  const sorted = [...lines].sort((a, b) => b.reach * b.spread - a.reach * a.spread)
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn('absolute inset-0 size-full overflow-visible')}
      role="group"
      aria-label={`${gun} sight lines`}
      style={{ pointerEvents: 'none' }}
    >
      {sorted.map((s) => (
        <Cone
          key={sightId(s)}
          s={s}
          grid={grid}
          gun={gun}
          on={active === sightId(s)}
          dim={!!active && active !== sightId(s)}
          onPick={(id) => onPick(active === id ? undefined : id)}
          onHover={onHover}
        />
      ))}
    </svg>
  )
}
