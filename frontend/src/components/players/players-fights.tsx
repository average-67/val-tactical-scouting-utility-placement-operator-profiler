import type { ReactNode } from 'react'
import type { Fights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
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
  { key: 'kd', label: 'K/D', tip: 'Kills for each death', sort: kd, cell: kdText },
  {
    key: 'adr',
    label: 'ADR',
    tip: 'Average damage to the other team a round',
    sort: perRound,
    cell: perRound,
  },
  {
    key: 'kast',
    label: 'KAST',
    tip: 'Rounds with a kill, an assist, survived, or traded within 5 s',
    sort: (f) => rankOf(f.kast),
    cell: (f, _, title) => <Pct title={title} share={f.kast} />,
  },
  {
    key: 'head',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    sort: (f) => rankOf(f.head),
    cell: (f, _, title) => <Pct title={title} share={f.head} unit="hits" />,
  },
  {
    key: 'fk',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    sort: (f) => rankOf(f.first_kills),
    cell: (f, _, title) => <Pct title={title} share={f.first_kills} />,
  },
  {
    key: 'fd',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    sort: (f) => rankOf(f.first_deaths),
    cell: (f, _, title) => <Pct title={title} share={f.first_deaths} />,
  },
  {
    key: 'clutch',
    label: 'Clutches',
    tip: 'Rounds won after the player was the last of the team alive, of all such rounds',
    sort: (f) => rankOf(f.clutches),
    cell: (f, _, title) => <Pct title={title} share={f.clutches} />,
  },
]

export function ScoreboardBlock({ players }: { players: Fought[] }) {
  const [by, setBy] = useKept('player stats by', 'kd')
  const col = COLS.find((c) => c.key === by)!
  const rows = [...players].sort(
    (a, b) => col.sort(b.fights, detailMaps(b)) - col.sort(a.fights, detailMaps(a)),
  )
  return (
    <Block
      mark="crosshair"
      title="Player stats"
      sub="Every round of the window."
      lead="Press a column to sort or a name to open that player. Point at a percent or an average to see its count."
      className="mt-(--g)"
    >
      <Table label="Player stats" className="min-w-[920px]">
        <TableHeader>
          <TableRow>
            <TableHead>Player</TableHead>
            {COLS.map((c) => (
              <TableHead
                key={c.key}
                className={num}
                aria-sort={c.key === by ? 'descending' : undefined}
              >
                <Tip tip={c.tip}>
                  <button
                    type="button"
                    aria-pressed={c.key === by}
                    onClick={() => setBy(c.key)}
                    className={cn(
                      'press cursor-pointer rounded-sm px-1 py-0.5 max-sm:min-h-11',
                      c.key === by && 'text-accent-text',
                    )}
                  >
                    {c.label}
                    {c.key === by && ' ↓'}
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
                  {c.cell(p.fights, detailMaps(p), `${p.name}: ${c.label}`)}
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
      lead="Under each player: the site they hold on defence, then how many maps they played there on their usual agent. Point at a cell to see the agent."
      sub="The site is the one they stand nearest 20 s into their defence rounds. The agent is the one they played most on the map."
      className="mt-(--g)"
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
                <span className="flex items-center gap-2.5 font-medium max-sm:flex-col max-sm:items-start max-sm:gap-0">
                  <MapImage map={m} width={64} height={28} className="max-sm:hidden" />
                  <span className="text-section">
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
                        <SiteBadge
                          site={String(line.agent_maps)}
                          said={`maps on ${capitalise(line.agent)}`}
                        />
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
