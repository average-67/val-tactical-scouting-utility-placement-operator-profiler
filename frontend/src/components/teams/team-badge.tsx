import { type TeamEntry, useTeams } from '@/api/generated'
import { CORNER_FLAG, Flag, FLAGGED } from '@/components/shared/pictures/player-flag'
import { ok } from '@/lib/query/api'
import { teamPlace } from '@/lib/teams/team-info'
import { cn } from '@/lib/utils'

const SHAPES = {
  circle: <circle cx="24" cy="24" r="22.75" />,
  shield: <path d="M24 3 43 9v14c0 11-8 19-19 23C13 42 5 34 5 23V9Z" />,
  square: <rect x="1.25" y="1.25" width="45.5" height="45.5" rx="7" />,
  hexagon: <path d="M24 2 43 13v22L24 46 5 35V13Z" />,
  diamond: <path d="M24 1 47 24 24 47 1 24Z" />,
}
const KINDS = Object.keys(SHAPES) as (keyof typeof SHAPES)[]
const COLOURS = 10

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

type TeamBadgeProps = {
  slug: string
  tag: string
  className?: string
}

export function TeamBadge({ slug, tag, className }: TeamBadgeProps) {
  const own = ok(useTeams().data)?.find((t) => t.slug === slug)
  const flag = own && teamPlace(own)?.flag
  return (
    <span className={cn(FLAGGED, 'size-16', className)}>
      <Mark slug={slug} tag={tag} own={own} />
      {flag && <Flag src={flag} className={CORNER_FLAG} />}
    </span>
  )
}

type MarkProps = { slug: string; tag: string; own?: TeamEntry }

function Mark({ slug, tag, own }: MarkProps) {
  const h = hash(slug)
  if (own?.logo) {
    const box = 'size-full object-contain'
    return own.logo_dark ? (
      <>
        <img src={own.logo_dark} alt="" className={cn('logo-dark', box)} />
        <img src={own.logo} alt="" className={cn('logo-light', box)} />
      </>
    ) : (
      <img src={own.logo} alt="" className={box} />
    )
  }
  const colour = own?.colour ?? `var(--badge-${(h % COLOURS) + 1})`
  const ink = own?.ink ?? 'var(--badge-ink)'
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-full">
      <g fill={colour} stroke={ink} strokeOpacity={0.25} strokeWidth={2.5}>
        {SHAPES[KINDS[Math.floor(h / COLOURS) % KINDS.length]]}
      </g>
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="middle"
        fill={ink}
        fontSize={tag.length > 3 ? 11 : 13}
        fontWeight={700}
      >
        {tag}
      </text>
    </svg>
  )
}
