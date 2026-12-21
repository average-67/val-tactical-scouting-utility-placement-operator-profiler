import { useState } from 'react'
import { useHistory } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block, Seg } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { DuelMode, duelGrid, signed } from './duels-data'
import type { DuelCell } from './duels-data'

const MODES: readonly (readonly [DuelMode, string])[] = [
  [DuelMode.all, 'All kills'],
  [DuelMode.first, 'First kills'],
  [DuelMode.operator, 'Operator kills'],
]

const KIND: Record<DuelMode, string> = {
  all: 'kills',
  first: 'first kills of the round',
  operator: 'kills with an Operator',
}

type DuelsBlockProps = { team: string; opponent: string; window?: string }

type CellProps = { c: DuelCell | null; top: number; tip: string }

function Cell({ c, top, tip }: CellProps) {
  if (!c) return <td className="h-14 rounded-sm bg-track/50 text-faint">—</td>
  const mix = c.diff === 0 ? 0 : Math.round(10 + 50 * (Math.abs(c.diff) / top))
  return (
    <Tip tip={tip}>
      <td
        tabIndex={0}
        className="h-14 min-w-20 rounded-sm px-1 tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
        style={{
          background: `color-mix(in oklab, var(--${c.diff >= 0 ? 'positive' : 'negative'}) ${mix}%, var(--track))`,
        }}
      >
        <span className="block font-medium">
          {c.kills}–{c.deaths}
        </span>
        <span className="block text-caption text-muted-foreground">{signed(c.diff)}</span>
      </td>
    </Tip>
  )
}

// Every pair of players across the two teams: kills against deaths, summed over the maps they played.
export function DuelsBlock({ team, opponent, window }: DuelsBlockProps) {
  const [mode, setMode] = useState<DuelMode>(DuelMode.all)
  const { name } = useTeamList()
  const h = ok(useHistory(team, { window, opponent }).data)
  const maps = h?.matches.flatMap((s) => s.maps) ?? []
  const g = duelGrid(maps, mode)
  if (!h || maps.every((m) => m.duels.length === 0)) return null
  return (
    <Block
      title="Who wins which duel?"
      sub="Each cell: how many times the player on the left killed the player on top, then how many times he was killed by him. Green: the left player wins more of them. Red: fewer. The five players with the most kills and deaths on each side."
      aside={<Seg label="Kills to count" value={mode} options={MODES} onChange={setMode} />}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Kills and deaths between the players of two teams</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                {name(team)} / {name(opponent)}
              </th>
              {g.cols.map((c) => (
                <th key={c} scope="col" className="text-label font-medium">
                  <PlayerFlag handle={c} />
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.rows.map((r, i) => (
              <tr key={r}>
                <th scope="row" className="pr-2 text-left font-medium whitespace-nowrap">
                  <PlayerFlag handle={r} />
                  {r}
                </th>
                {g.cells[i].map((c, j) => (
                  <Cell
                    key={g.cols[j]}
                    c={c}
                    top={g.top}
                    tip={
                      c
                        ? `${r} against ${g.cols[j]}: ${c.kills} of ${c.kills + c.deaths} ${KIND[mode]} went to ${r} (${signed(c.diff)})`
                        : ''
                    }
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-caption text-faint">
        Over the {maps.length} {maps.length === 1 ? 'map' : 'maps'} these teams played in the
        window. Kills–deaths for the {name(team)} player on the left.
      </p>
    </Block>
  )
}
