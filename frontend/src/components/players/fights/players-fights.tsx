import type { ReactNode } from 'react'
import type { Fights, MapFights, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Dashes } from '@/components/shared/charts/bars'
import { GoPicture } from '@/components/shared/layout/go'
import { Tip } from '@/components/shared/tips/hint'
import { Block } from '@/components/shared/layout/block'
import { MapImage } from '@/components/shared/pictures/map-image'
import { MapName, PlayerName } from '@/components/shared/layout/names'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useKept } from '@/hooks/screen/use-kept'
import { useLinks } from '@/hooks/address/use-links'
import type { Go } from '@/lib/nav/go'
import { countText, percentText, solid, rankOf } from '@/lib/stats/shapes'
import { rowOf, shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import {
  detailMaps,
  kd,
  kdText,
  mapRows,
  perMap,
  perRound,
  sideCard,
  totalsCard,
} from './fights-data'
import type { Fought } from './fights-data'
import { SiteBadge, siteOf } from '@/components/players/site-badge'

const num = 'px-2 tabular-nums whitespace-nowrap'

type PctProps = { p: Fought; label: string; pick: (f: Fights) => ShareValue; unit?: string }

function Pct({ p, label, pick, unit }: PctProps) {
  const share = pick(p.fights)
  return (
    <span
      tabIndex={0}
      {...tipOn(sideCard(p.name, pick, p, { sub: label, unit }))}
      className={solid(share) ? undefined : 'text-muted-foreground'}
    >
      {percentText(share)}
    </span>
  )
}

type AverageProps = { p: Fought }

const Average = ({ p }: AverageProps) => {
  const { fights } = p
  const maps = detailMaps(p)
  return (
    <span
      tabIndex={0}
      {...tipOn({
        title: p.name,
        sub: 'Totals',
        count: unitCount(maps, 'maps'),
        rows: [
          { name: 'Kills', value: countText(fights.kills) },
          { name: 'Deaths', value: countText(fights.deaths) },
          { name: 'Assists', value: countText(fights.assists) },
        ],
      })}
    >
      {perMap(fights, maps).join(' / ')}
    </span>
  )
}

type Col = {
  key: string
  label: string
  tip: string
  dashes?: string
  sort: (f: Fights, maps: number, p: Fought) => number
  cell: (p: Fought) => ReactNode
}

const COLS: Col[] = [
  {
    key: 'all',
    label: 'Every map',
    tip: 'Kills, deaths and assists as the game counts them, average a map, over every map of the window. The other columns count the maps with round detail.',
    sort: (_, __, { totals }) => totals.kills / Math.max(totals.maps, 1),
    cell: (p) => (
      <span tabIndex={0} {...tipOn(totalsCard(p))}>
        {perMap(p.totals, p.totals.maps).join(' / ')}
      </span>
    ),
  },
  {
    key: 'maps',
    label: 'Maps',
    tip: 'Maps these numbers count',
    sort: (_, maps) => maps,
    cell: detailMaps,
  },
  {
    key: 'kda',
    label: 'K / D / A',
    tip: 'Kills, deaths and damage assists, average a map. An assist: they hit a player a teammate then killed',
    sort: (f, maps) => f.kills / Math.max(maps, 1),
    cell: (p) => <Average p={p} />,
  },
  {
    key: 'kd',
    dashes: 'bg-(--kind-smoke)',
    label: 'K/D',
    tip: 'Kills for each death',
    sort: kd,
    cell: (p) => kdText(p.fights),
  },
  {
    key: 'adr',
    dashes: 'bg-(--kind-flash)',
    label: 'ADR',
    tip: 'Average damage to the other team a round',
    sort: perRound,
    cell: (p) => perRound(p.fights),
  },
  {
    key: 'kast',
    dashes: 'bg-(--kind-recon)',
    label: 'KAST',
    tip: 'Rounds with a kill, an assist, a survival or a trade within 5 s',
    sort: (f) => rankOf(f.kast),
    cell: (p) => <Pct p={p} label="KAST" pick={(f) => f.kast} />,
  },
  {
    key: 'head',
    dashes: 'bg-(--kind-placeable)',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    sort: (f) => rankOf(f.head),
    cell: (p) => <Pct p={p} label="Headshots" pick={(f) => f.head} unit="hits" />,
  },
  {
    key: 'fk',
    dashes: 'bg-(--kind-wall)',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    sort: (f) => rankOf(f.first_kills),
    cell: (p) => <Pct p={p} label="First kills" pick={(f) => f.first_kills} />,
  },
  {
    key: 'fd',
    dashes: 'bg-(--kind-stall)',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    sort: (f) => rankOf(f.first_deaths),
    cell: (p) => <Pct p={p} label="First deaths" pick={(f) => f.first_deaths} />,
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
                      {c.cell(p)}
                      <Dashes part={partOf(c, p, rows)} look={c.dashes} />
                    </span>
                  ) : (
                    c.cell(p)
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

type MapAgentProps = { line: MapFights & { agent: string }; go: Go }

function MapAgent({ line, go }: MapAgentProps) {
  const agent = capitalise(line.agent)
  const site = siteOf(line.site)
  const held =
    site && line.site_rounds
      ? shareCard(`Defends ${line.site}`, line.site_rounds, { unit: 'rounds' })
      : undefined
  const played = shareCard(
    agent,
    { count: line.agent_maps, total: line.won.total },
    { unit: 'maps' },
  )
  return (
    <span className="flex items-center justify-center gap-1.5">
      {site ? (
        <span className="flex" {...tipOn(held)}>
          <SiteBadge site={site} said="defends" />
        </span>
      ) : (
        <span className="size-6.5 shrink-0" />
      )}
      <span className="flex" {...tipOn({ ...played, parts: held && [rowOf(held)] })}>
        <GoPicture go={go} label={agent}>
          <AgentIcon name={line.agent} size={26} />
        </GoPicture>
      </span>
    </span>
  )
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
                <span className="flex w-fit items-center" {...tipOn(mapsPlayed(players, m))}>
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
                return (
                  <TableCell key={p.name}>
                    <MapAgent line={{ ...line, agent: line.agent }} go={links.agent(line.agent)} />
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
