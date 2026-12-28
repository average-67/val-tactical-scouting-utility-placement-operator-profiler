import { FINE, type Fills, parts, SNOW } from '@/lib/app/winter-art'

/** Neon hums: each colour on its own beat. */
const NEON: Record<string, string> = { P: 'hum', C: 'hum hum-late', Y: 'hum hum-slow' }

type SpriteProps = { rows: readonly string[]; fills?: Fills; className?: string }

export const Sprite = ({ rows, fills, className }: SpriteProps) => (
  <svg
    width={rows[0].length * FINE}
    height={rows.length * FINE}
    viewBox={`0 0 ${rows[0].length} ${rows.length}`}
    shapeRendering="crispEdges"
    className={className}
  >
    {parts(rows).map(({ ink, d }) => (
      <path
        key={ink}
        d={d}
        fill={{ ...SNOW, ...fills }[ink]}
        className={
          ink in NEON ? NEON[ink] : 'motion-safe:transition-[fill] motion-safe:duration-500'
        }
      />
    ))}
  </svg>
)
