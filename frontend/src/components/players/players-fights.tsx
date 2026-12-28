import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Fights, MapFights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Hint, Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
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
import { percentOf, solid, rankOf } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { detailMaps, kd, kdText, mapRows, perMap, perRound } from './fights-data'
import type { Fought } from './fights-data'
import { SiteBadge, siteOf } from './site-badge'

const num = 'text-center tabular-nums'

function Pct({ share }: { share: ShareValue }) {
  if (!solid(share)) return <Share share={share} unit="rounds" compact />
  return <Hint tip={`${share.count}/${share.total}`}>{percentOf(share)}%</Hint>
}

type AverageProps = { fights: Fights; maps: number }

const Average = ({ fights, maps }: AverageProps) => (
  <Hint
    tip={`${fights.kills} / ${fights.deaths} / ${fights.assists} in ${maps} ${maps === 1 ? 'map' : 'maps'}`}
  >
    {perMap(fights, maps).join(' / ')}
  </Hint>
)

type Col = {
  key: string
  label: string
  tip: string
  sort: (f: Fights, maps: number) => number
  cell: (f: Fights, maps: number) => ReactNode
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
    cell: (f, maps) => <Average fights={f} maps={maps} />,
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
    cell: (f) => <Pct share={f.kast} />,
  },
  {
    key: 'head',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    sort: (f) => rankOf(f.head),
    cell: (f) => <Pct share={f.head} />,
  },
  {
    key: 'fk',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    sort: (f) => rankOf(f.first_kills),
    cell: (f) => <Pct share={f.first_kills} />,
  },
  {
    key: 'fd',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    sort: (f) => rankOf(f.first_deaths),
    cell: (f) => <Pct share={f.first_deaths} />,
  },
  {
    key: 'clutch',
    label: 'Clutches',
    tip: 'Rounds won after the player was the last of the team alive, of all such rounds',
    sort: (f) => rankOf(f.clutches),
    cell: (f) => <Pct share={f.clutches} />,
  },
]

type PickPlayer = (name: string) => void

export function ScoreboardBlock({ players, onPick }: { players: Fought[]; onPick: PickPlayer }) {
  const [by, setBy] = useState('kd')
  const col = COLS.find((c) => c.key === by)!
  const rows = [...players].sort(
    (a, b) => col.sort(b.fights, detailMaps(b)) - col.sort(a.fights, detailMaps(a)),
  )
  return (
    <Block
      mark="crosshair"
      title="Player stats"
      sub="Every round of the window."
      lead="Tap a column to sort, a name to see only that player, a percent or an average to see its count."
      className="mt-(--g)"
    >
      <div
        tabIndex={0}
        role="region"
        aria-label="Player stats"
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Table className="min-w-[880px]">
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
                      onClick={() => setBy(c.key)}
                      className={cn(
                        'cursor-pointer hover:text-foreground',
                        c.key === by && 'font-semibold text-foreground',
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
              <TableRow key={p.name} className="row-live">
                <TableCell className="py-2">
                  <button
                    type="button"
                    onClick={() => onPick(p.name)}
                    aria-label={`Filter by ${p.name}`}
                    className="flex cursor-pointer items-center gap-2 font-medium hover:text-accent-text"
                  >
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
                    {p.name}
                  </button>
                </TableCell>
                {COLS.map((c) => (
                  <TableCell key={c.key} className={cn(num, 'py-2')}>
                    {c.cell(p.fights, detailMaps(p))}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Block>
  )
}

const countText = (m: MapFights) => `${m.agent_maps}/${m.won.total}`

const countWidth = (p: Fought) => `${Math.max(...p.maps.map((m) => countText(m).length)) - 0.4}ch`

export function MapAgentsBlock({ players }: { players: Fought[] }) {
  const maps = mapRows(players)
  return (
    <Block
      mark="pin"
      title="Agents by map"
      lead="Under each player: their agent on the map, on how many of their maps there, and the site they hold on defence."
      sub="The agent is the one they played most there. The site is the one they stand nearest 20 s into their defence rounds."
      className="mt-(--g)"
    >
      <div
        tabIndex={0}
        role="region"
        aria-label="Agents by map"
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead>Map</TableHead>
              {players.map((p) => (
                <TableHead key={p.name} className="text-center">
                  <PlayerFlag handle={p.name} />
                  {p.name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {maps.map((m) => (
              <TableRow key={m}>
                <TableCell className="py-2">
                  <span className="flex items-center gap-2.5 font-medium">
                    <MapImage map={m} width={64} height={28} />
                    <span className="text-section">{mapTitle(m)}</span>
                  </span>
                </TableCell>
                {players.map((p) => {
                  const line = p.maps.find((x) => x.map === m)
                  if (!line?.agent)
                    return (
                      <TableCell key={p.name} className="text-center text-faint">
                        —
                      </TableCell>
                    )
                  const site = siteOf(line.site)
                  return (
                    <TableCell key={p.name} className="py-2">
                      <Tip
                        tip={`${capitalise(line.agent)} on ${line.agent_maps}/${line.won.total} maps; won ${line.won.count}/${line.won.total}; ${perMap(line.fights, line.won.total).slice(0, 2).join(' kills and ')} deaths a map${line.site_rounds ? `; nearest ${line.site} in ${line.site_rounds.count}/${line.site_rounds.total} defence rounds` : ''}`}
                      >
                        <span className="flex items-center justify-center gap-1.5" tabIndex={0}>
                          <AgentIcon name={line.agent} size={30} />
                          <span className="tabular-nums" style={{ minWidth: countWidth(p) }}>
                            {countText(line)}
                          </span>
                          {site ? (
                            <SiteBadge site={site} said="defends" />
                          ) : (
                            <span className="size-6.5 shrink-0" />
                          )}
                        </span>
                      </Tip>
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Block>
  )
}
