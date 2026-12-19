import { sideTone, sideWord } from '@/lib/text/format'
import type { Shot } from '@/lib/map/layer'

export function KillLines({ shots, label }: { shots: Shot[]; label: string }) {
  const top = Math.max(1, ...shots.map((s) => s.kills))
  return (
    <svg
      role="group"
      aria-label={`${label}: ${shots.length} lines`}
      viewBox="0 0 1000 1000"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {shots.map((s) => {
        const [x1, y1, x2, y2] = [
          s.from[0] * 1000,
          s.from[1] * 1000,
          s.to[0] * 1000,
          s.to[1] * 1000,
        ]
        const colour = `var(--${sideTone(s.side)})`
        const share = s.kills / top
        return (
          <g key={s.id} className="kill-line" style={{ color: colour }}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="transparent"
              strokeWidth={28}
              pointerEvents="stroke"
            >
              <title>{`${s.kills} kills in ${s.rounds} rounds, ${sideWord(s.side)}`}</title>
            </line>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              pathLength={1}
              stroke="currentColor"
              strokeWidth={3 + 6 * share}
              strokeOpacity={0.5 + 0.4 * share}
              className="kill-draw"
            />
            <circle cx={x1} cy={y1} r={7 + 6 * share} fill="currentColor" className="kill-dot" />
          </g>
        )
      })}
    </svg>
  )
}
