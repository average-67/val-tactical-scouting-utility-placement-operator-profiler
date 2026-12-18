import { useTeamInfo } from '@/lib/teams/team-info'
import { cn } from '@/lib/utils'

const SHAPES = {
  circle: <circle cx="24" cy="24" r="21" />,
  shield: <path d="M24 3 43 9v14c0 11-8 19-19 23C13 42 5 34 5 23V9Z" />,
  square: <rect x="4" y="4" width="40" height="40" rx="6" />,
  hexagon: <path d="M24 2 43 13v22L24 46 5 35V13Z" />,
  diamond: <path d="M24 1 47 24 24 47 1 24Z" />,
}
const KINDS = Object.keys(SHAPES) as (keyof typeof SHAPES)[]
const COLOURS = 10
// badge text size by tag length, so a tag like MIBR.GC fits the 48-unit badge
const FONT = [13, 13, 13, 13, 11, 9.5, 8, 7]

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function TeamBadge({
  slug,
  tag,
  className,
}: {
  slug: string
  tag: string
  className?: string
}) {
  const h = hash(slug)
  const own = useTeamInfo(slug)
  const colour = own.colour ?? `var(--badge-${(h % COLOURS) + 1})`
  const ink = own.ink ?? 'var(--badge-ink)'
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={cn('size-16 shrink-0', className)}>
      <g fill={colour} stroke={ink} strokeOpacity={0.25} strokeWidth={2.5}>
        {SHAPES[KINDS[Math.floor(h / COLOURS) % KINDS.length]]}
      </g>
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="middle"
        fill={ink}
        fontSize={FONT[Math.min(tag.length, FONT.length - 1)]}
        fontWeight={700}
      >
        {tag}
      </text>
    </svg>
  )
}
