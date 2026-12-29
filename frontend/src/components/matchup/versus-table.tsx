import type { MapDuel } from '@/api/generated'
import { Select } from '@/components/filters/filter-panel'
import { GoLink } from '@/components/shared/go'
import { EmptyState } from '@/components/shared/section'
import { Dot, Gap, NAME_CELL, NameTag, type PairPlayer } from '@/components/shared/pair-table'
import { usePick } from '@/hooks/use-pick'
import { cn } from '@/lib/utils'
import { busiest, DuelMode, DuelSide, tally } from './duels-data'

const GROUPS = [
  { mode: DuelMode.all, labels: ['Kills', 'Deaths'] },
  { mode: DuelMode.first, labels: ['First kills', 'First deaths'] },
  { mode: DuelMode.trade, labels: ['Trade kills', 'Trade deaths'] },
  { mode: DuelMode.damage, labels: ['Damage', 'Damage received'] },
] as const

const DOT = { [DuelSide.ours]: 'bg-chart-1', [DuelSide.theirs]: 'bg-chart-2' }
const CELL = 'min-w-20 border-t px-2'
const GROUP_START = 'border-l-3 border-l-foreground/10'

const LABEL = 'border-t bg-raised/50 px-2 font-semibold'

type DuelTeam = { tag: string; faceOf: (name: string) => PairPlayer }

type VersusTableProps = { duels: MapDuel[]; teams: Record<DuelSide, DuelTeam> }

export function VersusTable({ duels, teams }: VersusTableProps) {
  const { pick: picked, setPick: setPicked } = usePick('who')
  const options = Object.values(DuelSide).flatMap((side) =>
    busiest(duels, side).map((name) => ({
      side,
      name,
      value: `${side} ${name}`,
      label: name,
      note: teams[side].tag,
    })),
  )
  const chosen = options.find((o) => o.value === picked)
  if (picked && !chosen) {
    const asked = picked.slice(picked.indexOf(' ') + 1)
    return (
      <>
        <Select
          label="Player"
          any="Choose a player"
          required
          value=""
          options={options}
          onChange={setPicked}
        />
        <EmptyState
          what={`${asked} is not in the data`}
          why={`No duels of ${asked} between these teams with these filters.`}
        />
      </>
    )
  }
  const { side, name, value } = chosen ?? options[0]
  const foe = side === DuelSide.ours ? DuelSide.theirs : DuelSide.ours
  const own = duels.filter((d) => d[side] === name)
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Head to head"
      className="isolate overflow-x-auto rounded-md border focus-visible:outline-2 focus-visible:outline-ring"
    >
      <table className="w-full border-separate border-spacing-0 text-center">
        <caption className="sr-only">{name} against each player of the other team</caption>
        <thead>
          <tr className="h-16 bg-raised font-semibold [&>td]:border-t-0">
            <td className={cn(NAME_CELL, 'bg-raised')}>
              <Dot className={cn('top-1/2 left-1.5', DOT[side])} />
              <NameTag {...teams[side].faceOf(name)}>
                <Select
                  label="Player"
                  required
                  value={value}
                  options={options}
                  onChange={setPicked}
                  className="grow justify-between px-2 font-sans text-body font-semibold"
                />
              </NameTag>
            </td>
            <DuelCells duels={own} side={side} />
          </tr>
          <tr className="h-14">
            <th scope="col" className={cn(NAME_CELL, 'border-t')}>
              Against
            </th>
            <th scope="col" tabIndex={0} data-tip="Kills minus deaths" className={LABEL}>
              +/-
            </th>
            {GROUPS.flatMap(({ labels }) =>
              labels.map((label, i) => (
                <th key={label} scope="col" className={cn(LABEL, i === 0 && GROUP_START)}>
                  {label}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          {busiest(own, foe).map((rival) => (
            <tr key={rival} className="h-14">
              <th scope="row" className={cn(NAME_CELL, 'border-t')}>
                <Dot className={cn('top-1/2 left-1.5', DOT[foe])} />
                <Rival {...teams[foe].faceOf(rival)} />
              </th>
              <DuelCells duels={own.filter((d) => d[foe] === rival)} side={side} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const Rival = (p: PairPlayer) => (
  <NameTag {...p}>
    <GoLink go={p.link}>{p.name}</GoLink>
  </NameTag>
)

type DuelCellsProps = { duels: MapDuel[]; side: DuelSide }

function DuelCells({ duels, side }: DuelCellsProps) {
  const [kills, deaths] = tally(duels, DuelMode.all, side)
  return (
    <>
      <td className={CELL}>
        <Gap n={kills - deaths} />
      </td>
      {GROUPS.flatMap(({ mode, labels }) =>
        tally(duels, mode, side).map((n, i) => (
          <td key={labels[i]} className={cn(CELL, i === 0 && GROUP_START)}>
            {n.toLocaleString('en')}
          </td>
        )),
      )}
    </>
  )
}
