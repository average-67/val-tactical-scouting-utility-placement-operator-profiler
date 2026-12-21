import { useState } from 'react'
import { useHistory, useOverview } from '@/api/generated'
import type { Player, Share as ShareValue } from '@/api/generated'
import { Select } from '@/components/filters/filter-panel'
import { SeriesRow } from '@/components/history/series-row'
import { PairBars } from '@/components/shared/bars'
import { Block, Note } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ok } from '@/lib/query/api'
import { capitalise, mapTitle } from '@/lib/text/format'

const none = <span className="text-faint">none</span>

type PlayersProps = { players: Player[] }

export function LurkBlock({ players }: PlayersProps) {
  return (
    <Block
      title="Who stands far from the attack?"
      sub="Attack rounds a player stood 30 m or more from the other attackers, at 20, 40 or 60 s. A record, not a forecast."
    >
      <Table>
        <TableBody>
          {players.map((pl) => (
            <TableRow key={pl.name}>
              <TableCell className="font-medium">
                <PlayerFlag handle={pl.name} />
                {pl.name}
              </TableCell>
              <TableCell>
                {pl.lurks ? <Share share={pl.lurks.rounds} unit="attack rounds" percent /> : none}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {pl.lurks?.map && pl.lurks.callout
                  ? `most often at ${pl.lurks.callout}, ${mapTitle(pl.lurks.map)}`
                  : ''}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Block>
  )
}

type FlashDuelsProps = { team: string; window?: string }

export function FlashDuelsBlock({ team, window }: FlashDuelsProps) {
  const d = ok(useOverview(team, { window }).data)?.duels
  if (!d) return null
  return (
    <Block
      title="First duels with and without a flash"
      sub="First duels won, by whether a teammate flashed in the 2 s before the kill"
    >
      <PairBars
        names={['With a flash', 'Without a flash']}
        items={[{ key: 'duels', label: 'First duels won', a: d.with_flash, b: d.without_flash }]}
      />
    </Block>
  )
}

const cell = (s: ShareValue | null | undefined, unit: string) =>
  s ? <Share share={s} unit={unit} percent /> : none

export function CompareBlock({ players }: PlayersProps) {
  const [pick, setPick] = useState<[string, string]>([
    players[0]?.name ?? '',
    players[1]?.name ?? '',
  ])
  const [a, b] = pick.map((n) => players.find((p) => p.name === n))
  const options = players.map((p) => ({ value: p.name, label: p.name }))
  const rows: [string, (p: Player) => React.ReactNode][] = [
    ['Maps', (p) => cell(p.played, 'maps')],
    ['Rounds played', (p) => p.rounds],
    ['First kills', (p) => cell(p.opening, 'rounds')],
    ['Operator rounds survived', (p) => cell(p.operator_survival, 'rounds')],
    [
      'Every other team: Operator rounds survived',
      (p) => cell(p.league_operator_survival, 'rounds'),
    ],
    ['Far from the attack', (p) => cell(p.lurks?.rounds, 'attack rounds')],
  ]
  return (
    <Block title="Compare two players" sub="Both values side by side, no verdict">
      <div className="flex flex-wrap gap-2">
        <Select
          label="First player"
          value={pick[0]}
          options={options}
          required
          onChange={(v) => setPick([v, pick[1]])}
        />
        <Select
          label="Second player"
          value={pick[1]}
          options={options}
          required
          onChange={(v) => setPick([pick[0], v])}
        />
      </div>
      {a && b && (
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead />
              <TableHead>{a.name}</TableHead>
              <TableHead>{b.name}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(([label, f]) => (
              <TableRow key={label}>
                <TableCell className="text-muted-foreground">{label}</TableCell>
                <TableCell>{f(a)}</TableCell>
                <TableCell>{f(b)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Block>
  )
}

type ReviewProps = { team: string; window?: string; map?: string; agents: string[] }

export function ReviewBlock({ team, window, map, agents }: ReviewProps) {
  const [agent, setAgent] = useState(agents[0] ?? '')
  const q = useHistory(team, { window, map, agent: agent || undefined })
  const h = ok(q.data)
  return (
    <Block
      title="Review the series"
      sub="Series where the team played this agent, newest first. History, not a forecast."
    >
      <Select
        label="Agent"
        value={agent}
        any="Any agent"
        options={agents.map((x) => ({ value: x, label: capitalise(x) }))}
        onChange={setAgent}
      />
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="mt-3 h-40" />}
      {h && h.matches.length === 0 && <Note>No series match this filter in this window.</Note>}
      {h && (
        <ul className="mt-3">
          {h.matches.slice(0, 8).map((s) => (
            <SeriesRow key={s.key} s={s} team={team} />
          ))}
        </ul>
      )}
    </Block>
  )
}
