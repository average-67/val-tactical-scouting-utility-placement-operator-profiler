import type { HistoryMap, MapPlayer } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoLink, GoPicture } from '@/components/shared/go'
import { MapImage } from '@/components/shared/map-image'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

const kdaTip = (p: MapPlayer, map: string) =>
  tip(
    `${p.name} on ${mapTitle(map)}`,
    `${unitCount(p.kills, 'kills')}, ${unitCount(p.deaths, 'deaths')}, ${unitCount(p.assists, 'assists')}`,
    `${Math.round(p.damage / Math.max(p.rounds, 1))} damage a round, ${unitCount(p.rounds, 'rounds')}`,
  )

const resultOf = (won: boolean | null) =>
  won === null
    ? { word: 'level', tone: 'bg-secondary' }
    : won
      ? { word: 'won', tone: 'bg-positive/25' }
      : { word: 'lost', tone: 'bg-negative/25' }

type MapNameProps = { m: HistoryMap; team: string }

function MapName({ m, team }: MapNameProps) {
  const links = useLinks(team)
  const { word, tone } = resultOf(m.won)
  return (
    <span className="flex items-center gap-2.5 text-left max-sm:flex-col max-sm:items-start max-sm:gap-1">
      <span className="max-sm:hidden">
        <MapImage map={m.map} width={64} height={28} className="block" />
      </span>
      <GoLink go={links.map(m.map)} className="font-medium sm:w-18">
        {mapTitle(m.map)}
      </GoLink>
      <span
        className={cn(
          'min-w-14 rounded-xs px-2 py-1 text-center leading-none font-semibold tabular-nums',
          tone,
        )}
      >
        <span className="sr-only">{word} </span>
        {m.score.count}:{m.score.total - m.score.count}
      </span>
    </span>
  )
}

type PlayerCellProps = { p: MapPlayer; map: string; team: string }

function PlayerCell({ p, map, team }: PlayerCellProps) {
  const links = useLinks(team)
  return (
    <span className="inline-flex items-center gap-2 align-middle whitespace-nowrap tabular-nums">
      {p.agent && (
        <GoPicture go={links.agent(p.agent, map)} label={capitalise(p.agent)}>
          <AgentIcon name={p.agent} size={24} />
        </GoPicture>
      )}
      <span tabIndex={0} data-tip={kdaTip(p, map)} className="min-w-[9ch] text-left">
        {p.kills} / {p.deaths} / {p.assists}
      </span>
    </span>
  )
}

type KdaTableProps = {
  label: string
  games: HistoryMap[]
  team: string
  shown: string
}

export function KdaTable({ label, games, team, shown }: KdaTableProps) {
  const { player: playerPage } = useLineup(team)
  const names = [...new Set(games.flatMap((m) => m.players.map((p) => p.name)))].toSorted()
  return (
    <div className="rounded-md bg-card">
      <Table label={label} className="min-w-[48rem] table-fixed sm:min-w-[54rem]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-28 sm:w-56">Map</TableHead>
            {names.map((player) => (
              <TableHead key={player}>
                <GoLink go={playerPage(player)}>{player}</GoLink>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {games.map((m) => (
            <TableRow
              key={`${m.game_number}-${m.map}`}
              aria-current={m.map === shown || undefined}
              className={cn(m.map === shown && 'bg-accent-tint')}
            >
              <TableCell>
                <MapName m={m} team={team} />
              </TableCell>
              {names.map((player) => {
                const p = m.players.find((x) => x.name === player)
                return (
                  <TableCell key={player}>
                    {p ? (
                      <PlayerCell p={p} map={m.map} team={team} />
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
  )
}
