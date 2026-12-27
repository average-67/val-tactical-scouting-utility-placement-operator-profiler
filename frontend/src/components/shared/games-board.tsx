import { GameTile } from '@/components/shared/game-tile'
import { Share } from '@/components/shared/share'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import type { GameItem } from '@/lib/text/game-items'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const LATEST = 3

const tone = (won?: boolean | null) =>
  won == null ? 'bg-faint' : won ? 'bg-positive' : 'bg-negative'

/** One bar per game, oldest first: up when won, down when lost. */
function ResultBars({ items }: { items: GameItem[] }) {
  return (
    <div aria-hidden className="mt-2 flex h-7 gap-px">
      {items.toReversed().map((g) => (
        <span
          key={g.id}
          className={cn(
            'h-3 max-w-3 min-w-0 flex-1 rounded-[1px]',
            tone(g.won),
            g.won == null ? 'self-center' : g.won ? 'self-start' : 'self-end',
          )}
        />
      ))}
    </div>
  )
}

/** The games behind a number: every result as a bar, then the latest series with a picture per game. */
export function GamesBoard({ items }: { items: GameItem[] }) {
  const { name, options } = useTeamList()
  const known = items.filter((g) => g.won != null)
  const series = new Map<string, GameItem[]>()
  for (const g of items) {
    const key = `${g.date}|${g.opponent}`
    series.set(key, [...(series.get(key) ?? []), g])
  }
  return (
    <div>
      {known.length > 0 && (
        <p className="text-sm">
          Won{' '}
          <Share
            share={{ count: known.filter((g) => g.won).length, total: known.length }}
            unit={APP.unit}
            percent
          />
        </p>
      )}
      {known.length > 1 && <ResultBars items={items} />}
      <ul className="mt-2 grid gap-1">
        {[...series.values()].slice(0, LATEST).map((games) => {
          const [{ id, date, opponent }] = games
          const team = name(opponent)
          return (
            <li
              key={id}
              className="grid grid-cols-[1.75rem_6.5rem_1fr] items-center gap-2 rounded-md bg-raised px-2 py-1.5"
            >
              <TeamBadge
                slug={opponent}
                tag={options.find((o) => o.slug === opponent)?.tag ?? opponent.slice(0, 3)}
                className="size-7"
              />
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{team}</span>
                <span className="block text-caption text-faint">
                  {date ? shortDate(date) : 'date unknown'}
                </span>
              </span>
              <span className="flex flex-wrap gap-1">
                {games.map((g) => (
                  <span
                    key={g.id}
                    role="img"
                    aria-label={g.label}
                    data-tip={g.label}
                    className="relative overflow-hidden rounded-sm bg-secondary pb-[3px]"
                  >
                    <GameTile g={g} />
                    <span className={cn('absolute inset-x-0 bottom-0 h-[3px]', tone(g.won))} />
                  </span>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
