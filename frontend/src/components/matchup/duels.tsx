import { useState } from 'react'
import { useHistory } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { Block, Seg } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import type { Share } from '@/api/generated'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { DuelMode, duelGrid } from './duels-data'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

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

type CellProps = { share: Share | null; tip: string }

function Cell({ share, tip }: CellProps) {
  if (!share) return <td className="h-14 rounded-sm bg-track/50 text-faint">—</td>
  const small = isSmall(share)
  const off = percentOf(share) - 50
  return (
    <Tip tip={tip}>
      <td
        tabIndex={0}
        className={cn(
          'h-14 min-w-20 rounded-sm px-1 tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
          small && 'bg-track text-muted-foreground',
        )}
        style={
          small || off === 0
            ? undefined
            : {
                background: `color-mix(in oklab, var(--${off > 0 ? 'positive' : 'negative'}) ${Math.min(45, 10 + 2 * Math.abs(off))}%, var(--track))`,
              }
        }
      >
        {!small && <span className="block font-medium">{percentOf(share)}%</span>}
        <span className="block text-caption">
          {share.count} of {share.total}
        </span>
      </td>
    </Tip>
  )
}

export function DuelsBlock({ team, opponent, window }: DuelsBlockProps) {
  const [mode, setMode] = useState<DuelMode>(DuelMode.all)
  const { name } = useTeamList()
  const q = useHistory(team, { window, opponent })
  const h = ok(q.data)
  const maps = h?.matches.flatMap((s) => s.games) ?? []
  const g = duelGrid(maps, mode)
  if (!h || maps.every((m) => m.duels.length === 0)) return null
  return (
    <Block
      mark="skull"
      busy={q.isPlaceholderData}
      title="Who wins which duel?"
      sub="How many of the kills between the two went to the player on the left. The five players of each side who met most."
      lead="Green: the player on the left wins most of them. Red: loses most."
      aside={<Seg label="Kills" value={mode} options={MODES} onChange={setMode} />}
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
                    share={c}
                    tip={c ? tip(`${r} wins against ${g.cols[j]}`, gamesLine(c, KIND[mode])) : ''}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-caption text-faint">
        Over the {unitCount(maps.length)} these teams played in the window.
      </p>
    </Block>
  )
}
