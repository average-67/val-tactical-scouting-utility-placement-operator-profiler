import { Link } from '@tanstack/react-router'
import type { HistoryMap, MapPlayer } from '@/api/generated'
import { useCarriedSearch } from '@/components/app/sidebar-context'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePageSearch } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const kdaTip = (p: MapPlayer, map: string) =>
  tip(
    `${p.name} on ${mapTitle(map)}`,
    `${p.kills} kills, ${p.deaths} deaths, ${p.assists} assists`,
    `${Math.round(p.damage / Math.max(p.rounds, 1))} damage a round, ${p.rounds} rounds`,
  )

const linkClass =
  'rounded-sm px-1.5 hover:bg-accent-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-md:min-h-11'

type MapButtonProps = { m: HistoryMap; shown: boolean; onShow: () => void }

function MapButton({ m, shown, onShow }: MapButtonProps) {
  const score = `${m.score.count}:${m.score.total - m.score.count}`
  const result = m.won === null ? '' : m.won ? 'won ' : 'lost '
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={`${mapTitle(m.map)}, ${result}${score}`}
      onClick={onShow}
      className="press flex cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring max-sm:w-20 max-sm:flex-col max-sm:items-stretch max-sm:gap-1"
    >
      <span className="max-sm:hidden">
        <MapImage map={m.map} width={64} height={28} className="block" />
      </span>
      <span className="font-medium sm:w-18">{mapTitle(m.map)}</span>
      <span
        className={cn(
          'min-w-14 rounded-xs px-2 py-1 text-center leading-none font-semibold tabular-nums',
          m.won === null ? 'bg-secondary' : m.won ? 'bg-positive/25' : 'bg-negative/25',
        )}
      >
        {score}
      </span>
    </button>
  )
}

type KdaTableProps = {
  games: HistoryMap[]
  team: string
  shown: HistoryMap
  onShow: (m: HistoryMap) => void
}

export function KdaTable({ games, team, shown, onShow }: KdaTableProps) {
  const { window } = usePageSearch()
  const carried = useCarriedSearch(team, true)
  const lineup = [...new Set(games.flatMap((m) => m.players.map((p) => p.name)))].toSorted()
  return (
    <div className="rounded-md bg-card">
      <Table
        label="Kills, deaths and assists on each map"
        className={cn(lineup.length > 0 && 'min-w-[43rem]')}
      >
        <TableHeader>
          <TableRow>
            <TableHead>Map</TableHead>
            {lineup.map((player) => (
              <TableHead key={player} className="px-0">
                <Link
                  {...teamTarget(team, 'players', { ...carried, window, player })}
                  className={cn(linkClass, 'inline-flex items-center py-0.5 hover:text-foreground')}
                >
                  {player}
                </Link>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {games.map((m) => (
            <TableRow key={`${m.game_number}-${m.map}`}>
              <TableCell className="p-1.5">
                <MapButton m={m} shown={m === shown} onShow={() => onShow(m)} />
              </TableCell>
              {lineup.map((player) => {
                const p = m.players.find((x) => x.name === player)
                return (
                  <TableCell key={player} className="px-0 py-1.5">
                    {p ? (
                      <Link
                        {...teamTarget(team, 'players', { ...carried, window, map: m.map, player })}
                        data-tip={kdaTip(p, m.map)}
                        className={cn(
                          linkClass,
                          'inline-flex items-center gap-1.5 py-1 whitespace-nowrap tabular-nums',
                        )}
                      >
                        {p.agent && <AgentIcon name={p.agent} size={24} />}
                        <span className="min-w-[9ch] text-left">
                          {p.kills} / {p.deaths} / {p.assists}
                        </span>
                      </Link>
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
