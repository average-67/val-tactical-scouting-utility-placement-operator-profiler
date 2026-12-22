import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { bigRoundsGrid, CLUTCHES, MULTIKILLS, BIG_COLUMNS } from './big-rounds-data'
import type { BigCell } from './big-rounds-data'

type BigRoundsBlockProps = { players: Player[] }

function Cell({ c, edge }: { c: BigCell | null; edge?: boolean }) {
  const edgeCls = edge ? 'border-l-2 border-card' : ''
  if (!c) return <td className={`h-10 min-w-12 rounded-sm bg-track/50 ${edgeCls}`} />
  return (
    <Tip tip={c.tip}>
      <td
        tabIndex={0}
        className={`h-10 min-w-12 rounded-sm px-1 font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-ring ${edgeCls}`}
        style={{
          background: `color-mix(in oklab, var(--chart-1) ${Math.round(6 + 64 * c.strength)}%, var(--track))`,
        }}
      >
        {c.text}
      </td>
    </Tip>
  )
}

const GROUPS = [
  { label: 'Multikills (rounds)', span: MULTIKILLS.length },
  { label: 'Clutches (won/played)', span: CLUTCHES.length },
  { label: 'Spike (rounds)', span: 2 },
]

// Who makes the rounds that swing a map: multikills, clutches, plants and defuses.
export function BigRoundsBlock({ players }: BigRoundsBlockProps) {
  const rows = bigRoundsGrid(players)
  if (rows.every((r) => r.cells.every((c) => !c))) return null
  const starts = [MULTIKILLS.length, MULTIKILLS.length + CLUTCHES.length]
  return (
    <Block
      title="Who carries the big rounds?"
      sub="Multikills: rounds with that many kills. Clutches: rounds won out of rounds played as the last player alive against that many. Plants: attack rounds with the spike planted. Defuses: defence rounds with it defused."
      lead="Redder: a higher rate. Hover a cell for the count."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Big rounds by player</caption>
          <thead>
            <tr>
              <td />
              {GROUPS.map((g) => (
                <th
                  key={g.label}
                  colSpan={g.span}
                  className="text-label font-normal text-muted-foreground"
                >
                  {g.label}
                </th>
              ))}
            </tr>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Player
              </th>
              {BIG_COLUMNS.map((c) => (
                <th key={c} scope="col" className="text-label font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row" className="pr-2 text-left font-medium whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    {r.agent && <AgentIcon name={r.agent} size={20} />}
                    <span>
                      <PlayerFlag handle={r.name} />
                      {r.name}
                    </span>
                  </span>
                </th>
                {r.cells.map((c, i) => (
                  <Cell key={BIG_COLUMNS[i]} c={c} edge={starts.includes(i)} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}
