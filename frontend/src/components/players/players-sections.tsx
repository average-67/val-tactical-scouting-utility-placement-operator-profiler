import type { Player } from '@/api/generated'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, KpiStrip, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { RoleGlyph, RoleIcon } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { HeatCell, HeatCellLegend, Kpi } from '@/components/shared/viz'
import { useTop } from '@/hooks/use-top'
import { capitalise } from '@/lib/text/format'
import { ROLE_NAME } from '@/lib/game/val-assets'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { agentRate, roleRows } from './players-data'
import type { PlayerTop } from './players-data'

const pick =
  'cursor-pointer rounded-sm text-left hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-ring'

type PlayerFilter = (key: 'player' | 'agent', v: string) => void

type PlayersVerdictProps = { leans: PlayerTop[] }

export function PlayersVerdict({ leans }: PlayersVerdictProps) {
  const lines: Line[] = leans.slice(0, 3).map(({ pl, top }) => ({
    lead: `${pl.name} mostly plays ${capitalise(top.agent)}.`,
    rest: (
      <>
        <Share share={top.maps} unit="maps" percent /> of their maps.
      </>
    ),
  }))
  const lead = leans[0]?.top.agent
  return (
    <Verdict
      lines={lines}
      empty="No player takes one agent in half of their maps: the pools are spread out."
      image={lead && <AgentIcon name={lead} size={150} className="rounded-none bg-transparent" />}
    />
  )
}

type PlayersKpisProps = { tops: PlayerTop[] }

export function PlayersKpis({ tops }: PlayersKpisProps) {
  return (
    <KpiStrip>
      {tops.map(({ pl, top }) => (
        <Kpi
          key={pl.name}
          label={`${pl.name} on ${capitalise(top.agent)}`}
          share={top.maps}
          unit="maps"
        />
      ))}
    </KpiStrip>
  )
}

type AgentHeatBlockProps = { players: Player[]; cols: string[] }

export function AgentHeatBlock({ players, cols }: AgentHeatBlockProps) {
  return (
    <Block
      title="Which agents does each player use?"
      sub="Share of the player's maps on each agent; hatched: fewer than 8 maps"
    >
      <div
        tabIndex={0}
        role="region"
        aria-label="Agents by player"
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Table className="min-w-[460px] border-separate border-spacing-0">
          <TableHeader>
            <TableRow className="border-0">
              <TableHead className="p-0" />
              {cols.map((a) => (
                <TableHead key={a} className="px-0.5 pt-0 pb-1 font-normal">
                  <span className="flex flex-col items-center gap-0.5 text-caption text-muted-foreground">
                    <AgentIcon name={a} size={28} />
                    {capitalise(a)}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {players.map((pl) => (
              <TableRow key={pl.name} className="border-0">
                <TableCell className="pr-2 font-medium">
                  <PlayerFlag handle={pl.name} />
                  {pl.name}
                </TableCell>
                {cols.map((a) => {
                  const r = agentRate(pl, a)
                  return r ? (
                    <HeatCell key={a} share={r} />
                  ) : (
                    <TableCell key={a} className="p-0.5">
                      <div className="h-10" />
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <HeatCellLegend />
    </Block>
  )
}

type RolesBlockProps = { players: Player[] }

export function RolesBlock({ players }: RolesBlockProps) {
  return (
    <Block
      title="Which roles do they play?"
      sub="Player-maps on agents of each role, out of all player-maps in the window"
    >
      <BarList
        unit="maps"
        items={roleRows(players).map(({ role, share }) => ({
          key: role,
          label: ROLE_NAME[role],
          icon: <RoleGlyph role={role} size={20} />,
          share,
        }))}
      />
    </Block>
  )
}

type PoolsCardProps = { players: Player[]; onFilter: PlayerFilter }

export function PoolsCard({ players, onFilter }: PoolsCardProps) {
  const rows = useTop(players, 10)
  return (
    <Card asChild className="mt-(--g) overflow-x-auto shadow-1 p-(--g)">
      <section>
        <h2 className="text-section font-semibold">Players and agent pools</h2>
        <Table className="mt-3 min-w-[520px]">
          <TableHeader>
            <TableRow>
              <TableHead>Player</TableHead>
              <TableHead className="text-right">Maps</TableHead>
              <TableHead className="pl-6">Agents, most played first</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.rows.map((pl) => (
              <PoolRow key={pl.name} pl={pl} onFilter={onFilter} />
            ))}
          </TableBody>
        </Table>
        {rows.toggle}
      </section>
    </Card>
  )
}

type PoolRowProps = { pl: Player; onFilter: PlayerFilter }

function PoolRow({ pl, onFilter }: PoolRowProps) {
  return (
    <TableRow className="row-live align-top">
      <TableCell className="py-2 font-medium">
        <button
          type="button"
          aria-label={`Filter by ${pl.name}`}
          onClick={() => onFilter('player', pl.name)}
          className={pick}
        >
          <PlayerFlag handle={pl.name} />
          {pl.name}
          <PlayerRegion handle={pl.name} />
        </button>
      </TableCell>
      <TableCell className="py-2 text-right">
        <Share share={pl.played} unit="maps" percent compact />
        <span className="xn"> maps</span>
      </TableCell>
      <TableCell className="py-2 pl-6">
        <ul className="space-y-1.5">
          {pl.agents.map((a) => (
            <li key={a.agent} className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={`Filter by ${capitalise(a.agent)}`}
                onClick={() => onFilter('agent', a.agent)}
                className={`flex items-center gap-2.5 ${pick}`}
              >
                <AgentIcon name={capitalise(a.agent)} size={22} />
                <RoleIcon agent={a.agent} size={14} />
                <span className="w-24 truncate">{capitalise(a.agent)}</span>
              </button>
              <Share share={a.maps} unit="maps" percent />
            </li>
          ))}
        </ul>
      </TableCell>
    </TableRow>
  )
}
