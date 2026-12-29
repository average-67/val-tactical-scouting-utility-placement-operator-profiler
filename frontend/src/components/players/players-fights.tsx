import type { ReactNode } from 'react'
import type { Fights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Dashes } from '@/components/shared/bars'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { MapName, PlayerName } from '@/components/shared/names'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useKept } from '@/hooks/use-kept'
import { countText, percentText, solid, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { detailMaps, kd, kdText, mapRows, perMap, perRound } from './fights-data'
import type { Fought } from './fights-data'
import { SiteBadge, siteOf } from './site-badge'

const num = 'tabular-nums whitespace-nowrap'

type PctProps = { title: string; share: ShareValue; unit?: string }

function Pct({ title, share, unit = 'rounds' }: PctProps) {
  if (!solid(share)) return <Share share={share} unit={unit} compact />
  return (
    <span tabIndex={0} data-tip={tip(title, gamesLine(share, unit))}>
      {percentText(share)}
    </span>
  )
}

type AverageProps = { title: string; fights: Fights; maps: number }

const Average = ({ title, fights, maps }: AverageProps) => (
  <span
    tabIndex={0}
    data-tip={tip(
      title,
      `${[fights.kills, fights.deaths, fights.assists].map(countText).join(' / ')} in ${unitCount(maps)}`,
    )}
  >
    {perMap(fights, maps).join(' / ')}
  </span>
)

type Col = {
  key: string
  label: string
  tip: string
  /** the colour of its dashes: one for each kind of number */
  fill?: string
  sort: (f: Fights, maps: number) => number
  cell: (f: Fights, maps: number, title: string) => ReactNode
}

const COLS: Col[] = [
  {
    key: 'maps',
    label: 'Maps',
    tip: 'Maps these numbers count',
    sort: (_, maps) => maps,
    cell: (_, maps) => maps,
  },
  {
    key: 'kda',
    label: 'K / D / A',
    tip: 'Kills, deaths and damage assists (hit a player a teammate then killed), average a map',
    sort: (f, maps) => f.kills / Math.max(maps, 1),
    cell: (f, maps, title) => <Average title={title} fights={f} maps={maps} />,
  },
  {
    key: 'kd',
    fill: 'bg-gold-tone',
    label: 'K/D',
    tip: 'Kills for each death',
    sort: kd,
    cell: kdText,
  },
  {
    key: 'adr',
    fill: 'bg-orange-tone',
    label: 'ADR',
    tip: 'Average damage to the other team a round',
    sort: perRound,
    cell: perRound,
  },
  {
    key: 'kast',
    fill: 'bg-green-tone',
    label: 'KAST',
    tip: 'Rounds with a kill, an assist, survived, or traded within 5 s',
    sort: (f) => rankOf(f.kast),
    cell: (f, _, title) => <Pct title={title} share={f.kast} />,
  },
  {
    key: 'head',
    fill: 'bg-violet-tone',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    sort: (f) => rankOf(f.head),
    cell: (f, _, title) => <Pct title={title} share={f.head} unit="hits" />,
  },
  {
    key: 'fk',
    fill: 'bg-blue-tone',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    sort: (f) => rankOf(f.first_kills),
    cell: (f, _, title) => <Pct title={title} share={f.first_kills} />,
  },
  {
    key: 'fd',
    fill: 'bg-pink-tone',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    sort: (f) => rankOf(f.first_deaths),
    cell: (f, _, title) => <Pct title={title} share={f.first_deaths} />,
  },
]

const partOf = ({ sort }: Col, p: Fought, all: Fought[]) =>
  Math.max(0, sort(p.fights, detailMaps(p))) /
  Math.max(0.01, ...all.map((x) => sort(x.fights, detailMaps(x))))

export function ScoreboardBlock({ players }: { players: Fought[] }) {
  const [by, setBy] = useKept('player stats by', 'kd')
  const [up, setUp] = useKept('player stats up', false)
  const col = COLS.find((c) => c.key === by)!
  const rows = [...players].sort(
    (a, b) =>
      (up ? -1 : 1) * (col.sort(b.fights, detailMaps(b)) - col.sort(a.fights, detailMaps(a))),
  )
  return (
    <Block
      mark="crosshair"
      title="Player stats"
      sub="Every round of the window."
      lead="Press a column to sort, again to turn it round, or a name to open that player. Point at a percent or an average to see its count."
    >
      <Table label="Player stats" className="min-w-[920px]">
        <TableHeader>
          <TableRow>
            <TableHead>Player</TableHead>
            {COLS.map((c) => (
              <TableHead
                key={c.key}
                className={num}
                aria-sort={c.key === by ? (up ? 'ascending' : 'descending') : undefined}
              >
                <Tip tip={c.tip}>
                  <button
                    type="button"
                    aria-pressed={c.key === by}
                    onClick={() => {
                      setUp(c.key === by && !up)
                      setBy(c.key)
                    }}
                    className={cn(
                      'press cursor-pointer rounded-sm px-1 py-0.5 max-sm:min-h-11',
                      c.key === by && 'text-accent-text',
                    )}
                  >
                    {c.label}
                    {c.key === by && (up ? ' ↑' : ' ↓')}
                  </button>
                </Tip>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.name}>
              <TableCell>
                <span className="flex items-center gap-2 font-medium">
                  <span className="flex -space-x-1.5">
                    {p.agents.slice(0, 3).map((a) => (
                      <AgentIcon
                        key={a.agent}
                        name={a.agent}
                        size={24}
                        className="ring-2 ring-card"
                      />
                    ))}
                  </span>
                  <PlayerFlag handle={p.name} />
                  <PlayerName name={p.name} />
                </span>
              </TableCell>
              {COLS.map((c) => (
                <TableCell key={c.key} className={num}>
                  {c.fill ? (
                    <span className="inline-block w-14">
                      {c.cell(p.fights, detailMaps(p), `${p.name}: ${c.label}`)}
                      <Dashes fill={c.fill} part={partOf(c, p, rows)} />
                    </span>
                  ) : (
                    c.cell(p.fights, detailMaps(p), `${p.name}: ${c.label}`)
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Block>
  )
}

const mapsPlayed = (players: Fought[], map: string) => {
  const n = Math.max(...players.map((p) => p.maps.find((m) => m.map === map)?.won.total ?? 0))
  return `${n} ${n === 1 ? 'map' : 'maps'}`
}

export function MapAgentsBlock({ players }: { players: Fought[] }) {
  const maps = mapRows(players)
  return (
    <Block
      mark="pin"
      title="Agents by map"
      lead="Under each player: the site they hold on defence, then the agent they play most there."
      sub="The site is the one they stand nearest 20 s into their defence rounds. The agent is the one they played most on the map."
    >
      <Table label="Agents by map" className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead>Map</TableHead>
            {players.map((p) => (
              <TableHead key={p.name}>
                <PlayerFlag handle={p.name} />
                <PlayerName name={p.name} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {maps.map((m) => (
            <TableRow key={m}>
              <TableCell>
                <span className="flex items-center gap-2.5">
                  <span className="relative isolate flex h-8 w-24 items-end overflow-hidden rounded-sm px-1.5 pb-0.5 font-semibold text-white [--accent-text:#fff]">
                    <MapImage map={m} width={96} height={32} className="absolute inset-0 -z-10" />
                    <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/80 to-black/10" />
                    <MapName map={m} />
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {mapsPlayed(players, m)}
                  </span>
                </span>
              </TableCell>
              {players.map((p) => {
                const line = p.maps.find((x) => x.map === m)
                if (!line?.agent)
                  return (
                    <TableCell key={p.name} className="text-faint">
                      —
                    </TableCell>
                  )
                const site = siteOf(line.site)
                return (
                  <TableCell key={p.name}>
                    <Tip
                      tip={tip(
                        capitalise(line.agent),
                        `Played: ${gamesLine({ count: line.agent_maps, total: line.won.total })}`,
                        `Won: ${gamesLine(line.won)}`,
                        `Kills and deaths a map: ${perMap(line.fights, line.won.total).slice(0, 2).join(' and ')}`,
                        line.site_rounds &&
                          `Nearest ${line.site}: ${gamesLine(line.site_rounds, 'defence rounds')}`,
                      )}
                    >
                      <span className="flex items-center justify-center gap-1.5" tabIndex={0}>
                        {site ? (
                          <SiteBadge site={site} said="defends" />
                        ) : (
                          <span className="size-6.5 shrink-0" />
                        )}
                        <AgentIcon name={line.agent} size={26} />
                      </span>
                    </Tip>
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Block>
  )
}
