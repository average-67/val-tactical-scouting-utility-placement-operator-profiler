import { rem } from '@/lib/app/grow'
import { FINE, type Fills, parts, SNOW } from '@/lib/app/winter/winter-art'

type SpriteProps = { rows: readonly string[]; fills?: Fills; className?: string }

export const Sprite = ({ rows, fills, className }: SpriteProps) => (
  <svg
    width={rem(rows[0].length * FINE)}
    height={rem(rows.length * FINE)}
    viewBox={`0 0 ${rows[0].length} ${rows.length}`}
    shapeRendering="crispEdges"
    className={className}
  >
    {parts(rows).map(({ ink, d }) => (
      <path
        key={ink}
        d={d}
        fill={{ ...SNOW, ...fills }[ink]}
        className="motion-safe:transition-[fill] motion-safe:duration-500"
      />
    ))}
  </svg>
)
