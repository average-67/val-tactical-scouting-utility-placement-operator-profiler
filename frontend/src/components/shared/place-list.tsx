import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { LineName } from '@/components/shared/bars'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { SideDot } from '@/components/shared/icons'
import { percentOf, solid } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type PlaceRow = {
  id: string
  name: string
  share: ShareValue
  // none: both sides together
  side?: string
  // who and what: an agent with the gun or the ability
  icon?: ReactNode
  player?: string | null
  // the league's share, drawn as a line on the bar
  league?: ShareValue
  // the small line under the bar: left and right
  what?: ReactNode
  note?: ReactNode
}

type PlaceListProps = {
  rows: PlaceRow[]
  unit: string
  percent?: boolean
  active?: string
  pinned?: string
  onHover: (id?: string) => void
  onPick?: (id: string) => void
}

// The places drawn on the map beside it, in the same order, for guns and utility alike: hover one
// to find it there.
export function PlaceList({
  rows,
  unit,
  percent,
  active,
  pinned,
  onHover,
  onPick,
}: PlaceListProps) {
  // with a league line the bar is a true percent; without, it is measured against the first row
  const top = Math.max(1, ...rows.map((r) => r.share.count))
  // the league's line is named once, on the first bar that has it
  const named = rows.find((r) => r.league && solid(r.league))?.id
  return (
    <ol className={cn('soft-in min-w-0', named && 'pt-1')}>
      {rows.map((r) => {
        const inner = (
          <>
            {r.icon}
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  {r.side && <SideDot side={r.side} />}
                  <span className="truncate font-medium">{r.name}</span>
                  {r.player && (
                    <span className="truncate text-label text-muted-foreground max-sm:hidden">
                      <PlayerFlag handle={r.player} />
                      {r.player}
                    </span>
                  )}
                </span>
                <Share share={r.share} unit={unit} percent={percent} />
              </span>
              <span
                className={cn(
                  'relative mt-1.5 block h-1.5 rounded-full bg-track',
                  // room for the line's name under the numbers
                  r.id === named && 'max-sm:mt-4',
                )}
              >
                <span
                  className={cn(
                    'bar-fill absolute inset-y-0 left-0 rounded-full',
                    !r.side ? 'bg-primary' : r.side === 'attacker' ? 'bg-side-1' : 'bg-side-2',
                  )}
                  style={{
                    width: `${r.league ? percentOf(r.share) : (100 * r.share.count) / top}%`,
                  }}
                />
                {r.league && solid(r.league) && (
                  <span
                    className="absolute -inset-y-1 w-0.5 bg-foreground"
                    style={{ left: `${percentOf(r.league)}%` }}
                  >
                    {r.id === named && (
                      <span aria-hidden>
                        <LineName at={percentOf(r.league)}>league</LineName>
                      </span>
                    )}
                    <span className="sr-only">League {percentOf(r.league)}%</span>
                  </span>
                )}
              </span>
              {(r.what || r.note || r.player) && (
                <span
                  className={cn(
                    'mt-1 flex justify-between gap-3 text-caption text-muted-foreground',
                    !r.what && !r.note && 'sm:hidden',
                  )}
                >
                  <span className="min-w-0 truncate">
                    {r.player && (
                      // the name line has no room for it on a phone
                      <span className="sm:hidden">
                        {r.player}
                        {r.what ? ', ' : ''}
                      </span>
                    )}
                    {r.what}
                  </span>
                  <span className="shrink-0">{r.note}</span>
                </span>
              )}
            </span>
          </>
        )
        const cls = cn(
          'flex w-full items-center gap-4 rounded-md px-2 py-2 text-left transition-colors duration-200',
          active === r.id && 'bg-secondary',
        )
        return (
          <li key={r.id} onMouseEnter={() => onHover(r.id)} onMouseLeave={() => onHover(undefined)}>
            {onPick ? (
              <button
                type="button"
                aria-pressed={pinned === r.id}
                onClick={() => onPick(r.id)}
                onFocus={() => onHover(r.id)}
                onBlur={() => onHover(undefined)}
                className={cn(cls, 'focus-visible:outline-2 focus-visible:outline-ring')}
              >
                {inner}
              </button>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
