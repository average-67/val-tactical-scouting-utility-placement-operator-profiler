import { useState } from 'react'
import type { ReactNode } from 'react'
import { useHistory } from '@/api/generated'
import type { Fights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { TeamBadge } from '@/components/teams/team-badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { percentOf, solid, rankOf } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'
import { detailMaps, kd, kdText, mapRows, perMap, perRound } from './fights-data'
import type { Fought } from './fights-data'

const num = 'text-right tabular-nums'

function Pct({ share }: { share: ShareValue }) {
  if (!solid(share)) return <Share share={share} unit="rounds" compact />
  return (
    <span className="inline-flex flex-col items-end leading-tight">
      <span>{percentOf(share)}%</span>
      <span className="text-caption text-faint">
        {share.count} of {share.total}
      </span>
    </span>
  )
}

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
    label: 'K / D / A a map',
    tip: 'Average kills, deaths and damage assists (hit a player a teammate then killed) a map',
    sort: (f, maps) => f.kills / Math.max(maps, 1),
    cell: (f, maps) => <span className="whitespace-nowrap">{perMap(f, maps).join(' / ')}</span>,
  },
  { key: 'kd', label: 'K/D', tip: 'Kills for each death', sort: kd, cell: kdText },
  {
    key: 'adr',
    label: 'Damage',
    tip: 'Damage to the other team per round',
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
      title="How does each player fight?"
      sub="Every round of the window."
      lead="Tap a column to sort, a name to see only that player."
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

export function MapAgentsBlock({ players }: { players: Fought[] }) {
  const maps = mapRows(players)
  return (
    <Block
      mark="pin"
      title="Who plays what on each map?"
      lead="Under each agent: the site they hold on defence."
      sub="Each player's most played agent on the map, and the site they stand nearest 20 s into their defence rounds."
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
                <TableHead key={p.name}>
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
                    {mapTitle(m)}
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
                  const site = line.site?.replace(/ Site$/, '')
                  return (
                    <TableCell key={p.name} className="py-2">
                      <Tip
                        tip={`${capitalise(line.agent)} on ${line.agent_maps} of ${line.won.total} maps; won ${line.won.count} of ${line.won.total}; ${perMap(line.fights, line.won.total).slice(0, 2).join(' kills and ')} deaths a map${line.site_rounds ? `; nearest ${line.site} in ${line.site_rounds.count} of ${line.site_rounds.total} defence rounds` : ''}`}
                      >
                        <span className="flex items-center gap-2" tabIndex={0}>
                          <AgentIcon name={line.agent} size={30} />
                          <span className="flex flex-col leading-tight">
                            <span className="tabular-nums">
                              {line.agent_maps} of {line.won.total}
                            </span>
                            {site && (
                              <span className="text-caption text-muted-foreground">
                                defends {site}
                              </span>
                            )}
                          </span>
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

type RecentProps = { players: Fought[]; team: string; window?: string; map?: string }

export function RecentBlock({ players, team, window, map }: RecentProps) {
  const q = useHistory(team, { window, map })
  const h = ok(q.data)
  const tag = useTeamList().options
  const rows = (h?.matches ?? [])
    .flatMap((s) => [...s.games].reverse().map((m) => ({ s, m })))
    .filter(({ m }) => m.players.length > 0)
    .slice(0, 8)
  if (!rows.length) return null
  return (
    <Block
      mark="pin"
      busy={q.isPlaceholderData}
      title="How did they play their last maps?"
      sub="The team's latest maps, newest first."
      lead="Kills / deaths / assists."
      className="mt-(--g)"
    >
      <div
        tabIndex={0}
        role="region"
        aria-label="Last maps"
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Table className="min-w-[820px]">
          <TableHeader>
            <TableRow>
              <TableHead>Map</TableHead>
              {players.map((p) => (
                <TableHead key={p.name}>{p.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="py-2 font-medium">Average of these maps</TableCell>
              {players.map((p) => {
                const lines = rows.flatMap(({ m }) => m.players.filter((x) => x.name === p.name))
                const sum = (k: 'kills' | 'deaths' | 'assists') =>
                  lines.reduce((n, x) => n + x[k], 0)
                return (
                  <TableCell key={p.name} className="py-2 font-medium tabular-nums">
                    {lines.length > 0
                      ? perMap(
                          { kills: sum('kills'), deaths: sum('deaths'), assists: sum('assists') },
                          lines.length,
                        ).join(' / ')
                      : '—'}
                  </TableCell>
                )
              })}
            </TableRow>
            {rows.map(({ s, m }) => (
              <TableRow key={`${s.key}-${m.game_number}-${m.map}`}>
                <TableCell className="py-2">
                  <span className="flex items-center gap-2.5">
                    <span className="w-[4.75rem] shrink-0 text-caption text-muted-foreground">
                      {shortDate(m.date || s.date)}
                    </span>
                    <TeamBadge
                      slug={s.opponent}
                      tag={tag.find((t) => t.slug === s.opponent)?.tag ?? s.opponent}
                      className="size-6"
                    />
                    <MapImage map={m.map} width={48} height={22} />
                    <span
                      className={cn(
                        'tabular-nums',
                        m.won ? 'font-semibold' : 'text-muted-foreground',
                      )}
                    >
                      {m.won === null ? '?' : m.won ? 'W' : 'L'} {m.score.count}:
                      {m.score.total - m.score.count}
                    </span>
                  </span>
                </TableCell>
                {players.map((p) => {
                  const mine = m.players.find((x) => x.name === p.name)
                  return (
                    <TableCell key={p.name} className="py-2">
                      {mine ? (
                        <span className="flex items-center gap-2 tabular-nums">
                          {mine.agent && <AgentIcon name={mine.agent} size={24} />}
                          {mine.kills} / {mine.deaths} / {mine.assists}
                        </span>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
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
