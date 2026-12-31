import type { ReactNode } from 'react'
import type { Fights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Dashes } from '@/components/shared/bars'
import { GoPicture } from '@/components/shared/go'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { MapName, PlayerName } from '@/components/shared/names'
import { PlayerFlag } from '@/components/shared/player-flag'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useKept } from '@/hooks/use-kept'
import { useLinks } from '@/hooks/use-links'
import { countText, percentText, solid, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { detailMaps, kd, kdText, mapRows, perMap, perRound, totalsTip } from './fights-data'
import type { Fought } from './fights-data'
import { SiteBadge, siteOf } from './site-badge'

const num = 'px-2 tabular-nums whitespace-nowrap'

type PctProps = { name: string; label: string; share: ShareValue; unit?: string }

function Pct({ name, label, share, unit = 'rounds' }: PctProps) {
  return (
    <span
      tabIndex={0}
      data-tip={tip(name, `${label}: ${gamesLine(share, unit)}`)}
      className={solid(share) ? undefined : 'text-muted-foreground'}
    >
      {percentText(share)}
    </span>
  )
}

type AverageProps = { name: string; fights: Fights; maps: number }

const Average = ({ name, fights, maps }: AverageProps) => (
  <span
    tabIndex={0}
    data-tip={tip(
      name,
      `Kills: ${countText(fights.kills)}`,
      `Deaths: ${countText(fights.deaths)}`,
      `Assists: ${countText(fights.assists)}`,
      `Maps: ${countText(maps)}`,
    )}
  >
    {perMap(fights, maps).join(' / ')}
  </span>
)

type Col = {
  key: string
  label: string
  tip: string
  dashes?: string
  sort: (f: Fights, maps: number, p: Fought) => number
  cell: (f: Fights, maps: number, p: Fought) => ReactNode
}

const COLS: Col[] = [
  {
    key: 'all',
    label: 'Every map',
    tip: 'Kills, deaths and assists as the game counts them, average a map, over every map of the window. The other columns count the maps with round detail.',
    sort: (_, __, { totals }) => totals.kills / Math.max(totals.maps, 1),
    cell: (_, __, p) => (
      <span tabIndex={0} data-tip={totalsTip(p)}>
        {perMap(p.totals, p.totals.maps).join(' / ')}
      </span>
    ),
  },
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
    cell: (f, maps, { name }) => <Average name={name} fights={f} maps={maps} />,
  },
  {
    key: 'kd',
    dashes: 'bg-(--kind-smoke)',
    label: 'K/D',
    tip: 'Kills for each death',
    sort: kd,
    cell: kdText,
  },
  {
    key: 'adr',
    dashes: 'bg-(--kind-flash)',
    label: 'ADR',
    tip: 'Average damage to the other team a round',
    sort: perRound,
    cell: perRound,
  },
  {
    key: 'kast',
    dashes: 'bg-(--kind-recon)',
    label: 'KAST',
    tip: 'Rounds with a kill, an assist, survived, or traded within 5 s',
    sort: (f) => rankOf(f.kast),
    cell: (f, _, { name }) => <Pct name={name} label="KAST" share={f.kast} />,
  },
  {
    key: 'head',
    dashes: 'bg-(--kind-placeable)',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    sort: (f) => rankOf(f.head),
    cell: (f, _, { name }) => <Pct name={name} label="Headshots" share={f.head} unit="hits" />,
  },
  {
    key: 'fk',
    dashes: 'bg-(--kind-wall)',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    sort: (f) => rankOf(f.first_kills),
    cell: (f, _, { name }) => <Pct name={name} label="First kills" share={f.first_kills} />,
  },
  {
    key: 'fd',
    dashes: 'bg-(--kind-stall)',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    sort: (f) => rankOf(f.first_deaths),
    cell: (f, _, { name }) => <Pct name={name} label="First deaths" share={f.first_deaths} />,
  },
]

const partOf = ({ sort }: Col, p: Fought, all: Fought[]) =>
  Math.max(0, sort(p.fights, detailMaps(p), p)) /
  Math.max(0.01, ...all.map((x) => sort(x.fights, detailMaps(x), x)))

export function ScoreboardBlock({ players }: { players: Fought[] }) {
  const [by, setBy] = useKept('player stats by', 'kd')
  const [up, setUp] = useKept('player stats up', false)
  const links = useLinks()
  const col = COLS.find((c) => c.key === by)!
  const rows = [...players].sort(
    (a, b) =>
      (up ? -1 : 1) * (col.sort(b.fights, detailMaps(b), b) - col.sort(a.fights, detailMaps(a), a)),
  )
  return (
    <Block
      mark="crosshair"
      title="Player stats"
      sub="Every round of the window."
      lead="Press a column to sort, again to turn it round, or a name to open that player. Point at a percent or an average to see its count."
    >
      <Table label="Player stats" className="min-w-[960px]">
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
                  <span className="flex gap-1.5">
                    {p.agents.slice(0, 3).map((a) => (
                      <GoPicture
                        key={a.agent}
                        go={links.agent(a.agent)}
                        label={capitalise(a.agent)}
                      >
                        <AgentIcon name={a.agent} size={24} />
                      </GoPicture>
                    ))}
                  </span>
                  <PlayerFlag handle={p.name} />
                  <PlayerName name={p.name} />
                </span>
              </TableCell>
              {COLS.map((c) => (
                <TableCell key={c.key} className={num}>
                  {c.dashes ? (
                    <span className="inline-block w-14">
                      {c.cell(p.fights, detailMaps(p), p)}
                      <Dashes part={partOf(c, p, rows)} look={c.dashes} />
                    </span>
                  ) : (
                    c.cell(p.fights, detailMaps(p), p)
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
  return unitCount(n, 'maps')
}

export function MapAgentsBlock({ players }: { players: Fought[] }) {
  const maps = mapRows(players)
  const links = useLinks()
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
                <span className="flex w-fit items-center" data-tip={mapsPlayed(players, m)}>
                  <span className="relative isolate flex h-8 w-24 items-end overflow-hidden rounded-sm px-1.5 pb-0.5 font-semibold text-white [--accent-text:var(--accent-photo)]">
                    <MapImage map={m} width={96} height={32} className="absolute inset-0 -z-10" />
                    <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 to-black/50" />
                    <MapName map={m} />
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
                        `Kills a map: ${perMap(line.fights, line.won.total)[0]}`,
                        `Deaths a map: ${perMap(line.fights, line.won.total)[1]}`,
                        line.site_rounds &&
                          `Nearest ${line.site}: ${gamesLine(line.site_rounds, 'defence rounds')}`,
                      )}
                    >
                      <span className="flex items-center justify-center gap-1.5">
                        {site ? (
                          <SiteBadge site={site} said="defends" />
                        ) : (
                          <span className="size-6.5 shrink-0" />
                        )}
                        <GoPicture go={links.agent(line.agent)} label={capitalise(line.agent)}>
                          <AgentIcon name={line.agent} size={26} />
                        </GoPicture>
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
