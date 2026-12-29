import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'

import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { SideDot } from '@/components/shared/icons'
import { percentOf, solid } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { Track } from './bars'

type PlaceRow = {
  id: string
  name: string
  share: ShareValue
  side?: string
  icon?: ReactNode
  player?: string | null
  league?: ShareValue
  what?: ReactNode
  note?: ReactNode
}

type PlaceListProps = {
  rows: PlaceRow[]
  unit: string
  active?: string
  pinned?: string
  onHover: (id?: string) => void
  onPick?: (id: string) => void
}

export function PlaceList({ rows, unit, active, pinned, onHover, onPick }: PlaceListProps) {
  const top = Math.max(1, ...rows.map((r) => r.share.count))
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
                    <span className="truncate text-label text-muted-foreground @max-md:hidden">
                      <PlayerFlag handle={r.player} />
                      {r.player}
                    </span>
                  )}
                </span>
                <Share share={r.share} unit={unit} percent />
              </span>
              <Track
                share={r.share}
                width={r.league ? undefined : (100 * r.share.count) / top}
                line={r.league && solid(r.league) ? percentOf(r.league) : undefined}
                name={r.id === named && 'league'}
                fill={!r.side ? undefined : r.side === 'attacker' ? 'bg-side-1' : 'bg-side-2'}
                className={cn('mt-1.5 h-1.5', r.id === named && 'mt-4')}
              />
              {r.league && solid(r.league) && (
                <span className="sr-only">League {percentOf(r.league)}%</span>
              )}
              {(r.what || r.note || r.player) && (
                <span
                  className={cn(
                    'mt-1 flex justify-between gap-3 text-caption text-muted-foreground',
                    !r.what && !r.note && '@md:hidden',
                  )}
                >
                  <span className="min-w-0 truncate">
                    {r.player && (
                      <span className="@md:hidden">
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
