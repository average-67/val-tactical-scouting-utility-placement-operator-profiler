import { CELL, type Fills, parts, SNOW } from '@/lib/app/winter-art'

type SpriteProps = { rows: readonly string[]; fills?: Fills; cell?: number; className?: string }

export const Sprite = ({ rows, fills, cell = CELL, className }: SpriteProps) => (
  <svg
    width={(rows[0].length + 2) * cell}
    height={(rows.length + 2) * cell}
    viewBox={`-1 -1 ${rows[0].length + 2} ${rows.length + 2}`}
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
