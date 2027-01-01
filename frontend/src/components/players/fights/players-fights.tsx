import type { ReactNode } from 'react'
import type { Fights, MapFights, Player, Share as ShareValue, Totals } from '@/api/generated'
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
import { percentText, rankOf, solid } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { rowOf, shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import {
  bigRounds,
  isFought,
  kd,
  kdText,
  mapRows,
  perMap,
  perRound,
  sideCard,
  totalsCard,
} from './fights-data'
import { SiteBadge, siteOf } from '@/components/players/site-badge'

const num = 'px-2 tabular-nums whitespace-nowrap'

type PctProps = { share: ShareValue; tip: TipCard }

const Pct = ({ share, tip }: PctProps) => (
  <span tabIndex={0} {...tipOn(tip)} className={solid(share) ? undefined : 'text-muted-foreground'}>
    {percentText(share)}
  </span>
)

const always = (label: string, pick: (t: Totals) => ShareValue) => ({
  sort: (p: Player) => rankOf(pick(p.totals)),
  cell: (p: Player) => {
    const share = pick(p.totals)
    return <Pct share={share} tip={shareCard(p.name, share, { sub: label, unit: 'rounds' })} />
  },
})

const inDetail = (label: string, pick: (f: Fights) => ShareValue, unit?: string) => ({
  sort: (p: Player) => (isFought(p) ? rankOf(pick(p.fights)) : undefined),
  cell: (p: Player) =>
    isFought(p) && (
      <Pct share={pick(p.fights)} tip={sideCard(p.name, pick, p, { sub: label, unit })} />
    ),
})

const NoDetail = ({ name }: { name: string }) => (
  <span
    tabIndex={0}
    className="text-faint"
    {...tipOn({
      title: name,
      sub: 'GRID sends damage, hits and who died first only for some matches, and none of theirs here is one.',
    })}
  >
    —
  </span>
)

type Col = {
  key: string
  label: string
  tip: string
  dashes?: string
  sort: (p: Player) => number | undefined
  cell: (p: Player) => ReactNode
}

const COLS: Col[] = [
  {
    key: 'maps',
    label: 'Maps',
    tip: 'Maps they played in this window',
    sort: (p) => p.totals.maps,
    cell: (p) => p.totals.maps,
  },
  {
    key: 'kda',
    label: 'K / D / A',
    tip: 'Kills, deaths and assists, average a map',
    sort: ({ totals }) => totals.kills / Math.max(totals.maps, 1),
    cell: (p) => (
      <span tabIndex={0} {...tipOn(totalsCard(p))}>
        {perMap(p.totals, p.totals.maps).join(' / ')}
      </span>
    ),
  },
  {
    key: 'kd',
    dashes: 'bg-(--kind-smoke)',
    label: 'K/D',
    tip: 'Kills for each death',
    sort: (p) => kd(p.totals),
    cell: (p) => kdText(p.totals),
  },
  {
    key: 'big',
    dashes: 'bg-(--kind-ultimate)',
    label: '2+ kills',
    tip: 'Rounds with two or more kills',
    ...always('Rounds with two or more kills', bigRounds),
  },
  {
    key: 'alive',
    dashes: 'bg-(--kind-other)',
    label: 'Survived',
    tip: 'Rounds they were not killed in',
    ...always('Rounds survived', (t) => t.survived),
  },
  {
    key: 'adr',
    dashes: 'bg-(--kind-flash)',
    label: 'ADR',
    tip: 'Average damage to the other team a round, where there is round detail',
    sort: (p) => (isFought(p) ? perRound(p.fights) : undefined),
    cell: (p) =>
      isFought(p) && (
        <span
          tabIndex={0}
          {...tipOn({
            title: p.name,
            sub: 'Damage a round',
            count: unitCount(p.fights.rounds, 'rounds'),
          })}
        >
          {perRound(p.fights)}
        </span>
      ),
  },
  {
    key: 'kast',
    dashes: 'bg-(--kind-recon)',
    label: 'KAST',
    tip: 'Rounds with a kill, an assist, a survival or a trade within 5 s',
    ...inDetail('KAST', (f) => f.kast),
  },
  {
    key: 'head',
    dashes: 'bg-(--kind-placeable)',
    label: 'Headshots',
    tip: 'Hits on the head, of all hits on head, body or legs',
    ...inDetail('Headshots', (f) => f.head, 'hits'),
  },
  {
    key: 'fk',
    dashes: 'bg-(--kind-wall)',
    label: 'First kills',
    tip: "Rounds the player made the round's first kill",
    ...inDetail('First kills', (f) => f.first_kills),
  },
  {
    key: 'fd',
    dashes: 'bg-(--kind-stall)',
    label: 'First deaths',
    tip: "Rounds the player was the round's first death",
    ...inDetail('First deaths', (f) => f.first_deaths),
  },
]

const partOf = ({ sort }: Col, p: Player, all: Player[]) =>
  Math.max(0, sort(p) ?? 0) / Math.max(0.01, ...all.map((x) => sort(x) ?? 0))

export function ScoreboardBlock({ players }: { players: Player[] }) {
  const [by, setBy] = useKept('player stats by', 'kd')
  const [up, setUp] = useKept('player stats up', false)
  const links = useLinks()
  const col = COLS.find((c) => c.key === by) ?? COLS[2]!
  const rows = players.toSorted((a, b) => {
    const [x, y] = [col.sort(a), col.sort(b)]
    if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined)
    return (up ? -1 : 1) * (y - x)
  })
  const some = !players.every(isFought)
  return (
    <Block
      mark="crosshair"
      title="Player stats"
      sub={
        some
          ? 'Every map of the window. The five columns from ADR on count the maps with round detail, and some players have none.'
          : 'Every map of the window. The five columns from ADR on count the maps with round detail.'
      }
      lead="Press a column to sort, again to turn it round, or a name to open that player. Point at a number to see its count."
    >
      <Table label="Player stats" className="min-w-[960px]">
        <TableHeader>
          <TableRow>
            <TableHead>Player</TableHead>
            {COLS.map((c) => (
              <TableHead
                key={c.key}
                className={num}
                aria-sort={c === col ? (up ? 'ascending' : 'descending') : undefined}
              >
                <Tip tip={c.tip}>
                  <button
                    type="button"
                    aria-pressed={c === col}
                    onClick={() => {
                      setUp(c === col && !up)
                      setBy(c.key)
                    }}
                    className={cn(
                      'press cursor-pointer rounded-sm px-1 py-0.5 max-sm:min-h-11',
                      c === col && 'text-accent-text',
                    )}
                  >
                    {c.label}
                    {c === col && (up ? ' ↑' : ' ↓')}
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
                      {c.cell(p) || <NoDetail name={p.name} />}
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

const mapsPlayed = (players: Player[], map: string) => {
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
          <AgentIcon name={line.agent} size={24} />
        </GoPicture>
      </span>
    </span>
  )
}

export function MapAgentsBlock({ players }: { players: Player[] }) {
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
