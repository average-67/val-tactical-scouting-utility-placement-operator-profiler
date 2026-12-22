import type { Reach } from '@/lib/map/reach'
import { sideColour } from './mark-logic'

type Props = {
  reaches: Reach[]
  active?: string
  onHover?: (id?: string) => void
  onPick?: (id: string) => void
}

// What each mark reaches, under the marks: the same drawing for a gun's angle and a cast. Light is
// all it can reach, solid is the part it does, the dot is where it ends; dashed is an estimate.
// The marks above are the buttons, so these are drawings only.
export function ReachLayer({ reaches, active, onHover, onPick }: Props) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {reaches.map((r) => {
        const on = active === r.id
        const colour = sideColour(r.side)
        const line = { stroke: colour, strokeWidth: 0.35, strokeOpacity: on ? 1 : 0.55 }
        return (
          <g
            key={r.id}
            data-reach={r.id}
            className="glide soft-in pointer-events-auto cursor-pointer"
            style={{ opacity: active && !on ? 0.18 : 1 }}
            onPointerEnter={() => onHover?.(r.id)}
            onPointerLeave={() => onHover?.(undefined)}
            onClick={(e) => {
              e.stopPropagation()
              onPick?.(r.id)
            }}
          >
            {r.area && <path d={r.area} fill={colour} fillOpacity={on ? 0.28 : 0.13} />}
            {r.core && <path d={r.core} fill={colour} fillOpacity={on ? 0.5 : 0.28} {...line} />}
            {r.end && (
              <>
                <line
                  x1={r.u * 100}
                  y1={r.v * 100}
                  x2={r.end.x}
                  y2={r.end.y}
                  className="stroke-foreground"
                  strokeOpacity={on ? 0.9 : 0.4}
                  strokeWidth={0.35}
                  strokeDasharray="1.2 0.9"
                />
                {r.radius && (
                  <circle
                    cx={r.end.x}
                    cy={r.end.y}
                    r={r.radius}
                    fill={colour}
                    fillOpacity={on ? 0.4 : 0.2}
                    {...line}
                    strokeDasharray={r.guess ? '1.2 0.9' : undefined}
                  />
                )}
                <rect
                  x={r.end.x - 0.7}
                  y={r.end.y - 0.7}
                  width={1.4}
                  height={1.4}
                  className="fill-foreground"
                  fillOpacity={on ? 1 : 0.6}
                />
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}
