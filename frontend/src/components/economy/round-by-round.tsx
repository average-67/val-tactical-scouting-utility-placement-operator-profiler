import { useState } from 'react'
import { type HistorySeries, RoundWinner, useHistory } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { HALF, roundShares } from '@/lib/stats/rounds'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const LATEST = 5
const CLEAR = 6 // points from half
const PISTOLS = [1, HALF + 1]
const Maps = { all: 'all', latest: 'latest' } as const
type Maps = (typeof Maps)[keyof typeof Maps]

const said = (n: number) =>
  PISTOLS.includes(n) ? `Round ${n}, pistol round` : `Round ${n} of the map`
const swap = (n: number) => n === HALF + 1 && 'ml-1.5 @md:ml-4'
const ROW = 'grid gap-x-3 gap-y-1 @3xl:grid-cols-[13rem_1fr] @3xl:items-center'
const CELLS = 'flex min-w-0 gap-0.5 @md:gap-1'

/** Which rounds of a map they win, and how the latest maps went, round under round. */
export function RoundByRound({ team, window }: { team: string; window?: string }) {
  const { name } = useTeamList()
  const [over, setOver] = useState<number>()
  const [counted, setCounted] = useState<Maps>(Maps.all)
  const matches = ok(useHistory(team, { window }).data)?.matches ?? []
  const maps = matches
    .flatMap((s: HistorySeries) => s.games.toReversed().map((g) => ({ ...g, against: s.opponent })))
    .filter((g) => g.rounds.length > 0)
  if (maps.length === 0) return null
  const latest = maps.slice(0, LATEST)
  const shares = roundShares(counted === Maps.all ? maps : latest)
  const column = (n: number) => ({
    onPointerEnter: () => setOver(n),
    onPointerLeave: () => setOver(undefined),
  })
  return (
    <Block
      mark="crosshair"
      title="Which rounds of a map do they win?"
      lead="Green and red: clearly more or less than half, the line. Under it: their latest maps, lit where they won the round."
      sub="Round 1 and 13 are pistol rounds. Overtime is left out."
      aside={
        <span className="ml-auto max-sm:ml-0">
          <Seg
            label="Bars"
            value={counted}
            options={[
              [Maps.all, `${maps.length} maps`],
              [Maps.latest, `Last ${latest.length}`],
            ]}
            onChange={setCounted}
          />
        </span>
      }
    >
      <div className="grid gap-3">
        <div className={ROW}>
          <span className="text-label text-muted-foreground @max-3xl:hidden">Rounds won</span>
          <ol aria-label="Rounds won, by round of the map" className={cn(CELLS, 'relative h-32')}>
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-[calc(50%_+_9px)] z-1 border-t border-dashed border-foreground/40"
            />
            {shares.map((s, i) => {
              const n = i + 1
              return (
                <li
                  key={n}
                  tabIndex={0}
                  {...column(n)}
                  data-tip={tip(said(n), `Won ${gamesLine(s, 'maps')}`)}
                  className={cn(
                    'group flex min-w-0 flex-1 flex-col justify-end text-center focus-visible:outline-2 focus-visible:outline-ring',
                    swap(n),
                  )}
                >
                  <span className="relative grow rounded-xs bg-foreground/5">
                    {live(s) && (
                      <span
                        className={cn(
                          'bar-fill absolute inset-x-0 bottom-0 rounded-xs',
                          isSmall(s)
                            ? 'bg-muted-foreground/30'
                            : percentOf(s) >= 50 + CLEAR
                              ? 'bg-win'
                              : percentOf(s) <= 50 - CLEAR
                                ? 'bg-loss'
                                : 'bg-muted-foreground/60',
                          over !== undefined && over !== n && 'opacity-40',
                        )}
                        style={{ height: `${percentOf(s)}%` }}
                      />
                    )}
                    <span className="sr-only">
                      {said(n)}: won {gamesLine(s, 'maps')}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      'h-[18px] font-label text-[11px] leading-[18px] text-muted-foreground',
                      PISTOLS.includes(n) && 'font-bold text-foreground',
                      !PISTOLS.includes(n) && n % 2 === 0 && '@max-md:invisible',
                    )}
                  >
                    {n}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
        {latest.map((m) => (
          <div key={`${m.date}${m.map}${m.against}`} className={ROW}>
            <span className="flex min-w-0 items-center gap-2 text-label">
              <MapImage map={m.map} width={44} height={20} />
              <span className="font-medium leading-4">
                {mapTitle(m.map)} <span className="text-muted-foreground">{name(m.against)}</span>
              </span>
              <span
                className={cn(
                  'ml-auto font-label font-bold',
                  m.won === null ? '' : m.won ? 'text-positive' : 'text-negative',
                )}
              >
                {m.score.count}:{m.score.total - m.score.count}
              </span>
            </span>
            <span
              role="img"
              aria-label={`Won ${m.score.count}/${m.score.total} rounds`}
              className={CELLS}
            >
              {shares.map((_, i) => {
                const n = i + 1
                const r = m.rounds.find((x) => x.number === n)
                const won = r?.winner === RoundWinner.team
                return (
                  <span
                    key={n}
                    {...column(n)}
                    data-tip={r && tip(`Round ${n}: ${won ? 'won' : 'lost'}`)}
                    className={cn(
                      'h-4 min-w-0 flex-1 rounded-xs transition-opacity',
                      !r ? 'bg-transparent' : won ? 'bg-win' : 'bg-loss/25',
                      over !== undefined && over !== n && 'opacity-40',
                      swap(n),
                    )}
                  />
                )
              })}
            </span>
          </div>
        ))}
      </div>
    </Block>
  )
}
