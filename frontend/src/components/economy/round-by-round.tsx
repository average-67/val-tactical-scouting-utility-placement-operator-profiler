import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { type HistorySeries, RoundWinner, useHistory } from '@/api/generated'
import { Columns } from '@/components/shared/columns'
import { Block, Seg } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { MapImage } from '@/components/shared/map-image'
import { useLinks } from '@/hooks/use-links'
import { useChoice } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { HALF, roundShares } from '@/lib/stats/rounds'
import { scaleTo } from '@/lib/stats/scale'
import { isSmall, live, percentOf, type Share } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { dateTip, shortDate } from '@/lib/text/history-text'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const LATEST = 5
const CLEAR = 6 // points from half
const PISTOLS = [1, HALF + 1]
const Maps = { all: 'all', latest: 'latest' } as const

const said = (n: number) =>
  PISTOLS.includes(n) ? `Round ${n}, pistol round` : `Round ${n} of the map`
const ROW =
  'grid grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-1 rounded-sm @3xl:grid-cols-[13rem_minmax(0,1fr)] @3xl:items-center'

const fillOf = (s: Share) =>
  isSmall(s)
    ? 'bg-chart-5'
    : percentOf(s) >= 50 + CLEAR
      ? 'bg-positive'
      : percentOf(s) <= 50 - CLEAR
        ? 'bg-negative'
        : 'bg-chart-5'

/** Which rounds of a map they win, and how the latest maps went, round under round. */
export function RoundByRound({ team, window }: { team: string; window?: string }) {
  const { name } = useTeamList()
  const links = useLinks()
  const [over, setOver] = useState<string>()
  const matches = ok(useHistory(team, { window }).data)?.matches ?? []
  const maps = matches
    .flatMap((s: HistorySeries) =>
      s.games.toReversed().map((g) => ({ ...g, key: s.key, day: s.date, against: s.opponent })),
    )
    .filter((g) => g.rounds.length > 0)
  const latest = maps.slice(0, LATEST)
  const [counted, setCounted] = useChoice('rounds', [
    [Maps.all, `${maps.length} maps`],
    [Maps.latest, `Last ${latest.length}`],
  ])
  if (maps.length === 0) return null
  const shares = roundShares(counted === Maps.all ? maps : latest)
  return (
    <Block
      mark="crosshair"
      title="Which rounds of a map do they win?"
      lead="Each column: the share of maps in which they won that round. Under it: their latest maps, one mark a round. Press a map to open its match."
      sub="Round 1 and 13 are pistol rounds. Overtime is left out."
      few="maps"
      controls={
        <Seg
          label="Bars"
          value={counted}
          options={[
            [Maps.all, `${maps.length} maps`],
            [Maps.latest, `Last ${latest.length}`],
          ]}
          onChange={setCounted}
        />
      }
    >
      <Legend
        items={[
          { name: 'Clearly over half', look: 'bg-positive' },
          { name: 'About half', look: 'bg-chart-5' },
          { name: 'Clearly under half', look: 'bg-negative' },
        ]}
      >
        <span>Rows: latest maps, lit where they won the round</span>
      </Legend>
      <div className="grid gap-3">
        <div className={ROW}>
          <span className="text-label text-muted-foreground @max-3xl:hidden">Rounds won</span>
          <Columns
            sm
            label="Rounds won, by round of the map"
            scale={scaleTo(100, 2)}
            hl={over}
            onHover={setOver}
            steps={shares.map((s, i) => {
              const n = i + 1
              return {
                key: String(n),
                parts: live(s) ? [{ key: 'won', value: percentOf(s), fill: fillOf(s) }] : [],
                few: isSmall(s),
                tip: tip(said(n), `Won: ${gamesLine(s, 'maps')}`),
                foot: (
                  <>
                    <span
                      aria-hidden
                      className={cn(
                        'text-mark whitespace-nowrap text-muted-foreground tabular-nums',
                        PISTOLS.includes(n) && 'font-bold text-foreground',
                        i % 3 !== 0 && '@max-md:invisible',
                      )}
                    >
                      {n}
                    </span>
                    <span className="sr-only">
                      {said(n)}: won {gamesLine(s, 'maps')}
                    </span>
                  </>
                ),
              }
            })}
          />
        </div>
        {latest.map((m) => {
          const score = `${m.score.count}:${m.score.total - m.score.count}`
          return (
            <Link
              key={`${m.key}${m.map}`}
              {...links.match(m.key, m.map)}
              aria-label={`${mapTitle(m.map)} against ${name(m.against)}, ${score}, ${dateTip(m.day)}. Won ${m.score.count}/${m.score.total} rounds`}
              className={cn(ROW, 'row-live focus-visible:outline-2 focus-visible:outline-ring')}
            >
              <span className="flex min-w-0 items-center gap-2 text-label">
                <MapImage map={m.map} width={44} height={20} />
                <span className="min-w-0 leading-4">
                  <span className="block font-medium underline underline-offset-3">
                    {mapTitle(m.map)}
                  </span>
                  <span className="block text-muted-foreground">
                    {name(m.against)}, {shortDate(m.day)}
                  </span>
                </span>
                <span
                  className={cn(
                    'ml-auto font-label font-bold',
                    m.won === null ? '' : m.won ? 'text-positive' : 'text-negative',
                  )}
                >
                  {score}
                </span>
              </span>
              <span className="flex min-w-0 gap-px pl-8">
                {shares.map((_, i) => {
                  const n = String(i + 1)
                  const r = m.rounds.find((x) => x.number === i + 1)
                  const won = r?.winner === RoundWinner.team
                  return (
                    <span
                      key={n}
                      onPointerEnter={() => setOver(n)}
                      onPointerLeave={() => setOver(undefined)}
                      data-tip={r && tip(`Round ${n}: ${won ? 'won' : 'lost'}`)}
                      className="min-w-0 flex-1"
                    >
                      <span
                        className={cn(
                          'block h-4 rounded-xs transition-opacity',
                          !r ? 'bg-transparent' : won ? 'bg-positive' : 'bg-negative/25',
                          over !== undefined && over !== n && 'opacity-40',
                        )}
                      />
                    </span>
                  )
                })}
              </span>
            </Link>
          )
        })}
      </div>
    </Block>
  )
}
