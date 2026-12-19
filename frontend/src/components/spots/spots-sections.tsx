import type { ReactNode } from 'react'
import { Evidence, Unit } from '@/api/generated'
import type { Spot, SpotsOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { Block, KpiStrip, Seg, Verdict } from '@/components/shared/layout'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import type { MapSide } from '@/components/map/use-map-view'
import { RateText } from '@/components/shared/rate'
import { EmptyState } from '@/components/shared/section'
import { Kpi } from '@/components/shared/viz'
import { Tip } from '@/components/shared/hint'
import { abilityTitle, DEFAULT_GRID } from '@/lib/map/layer'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { portrait } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { spotId, spotLines } from './spots-data'
import type { Removal } from './spots-data'

type SpotsVerdictProps = { kept: Spot[]; habits: Spot[] }

export function SpotsVerdict({ kept, habits }: SpotsVerdictProps) {
  return (
    <Verdict
      compact
      lines={spotLines(kept, habits)}
      empty={`0/${kept.length} spots on this map are habits. A habit is a setup in 4 or more maps, well above the league.`}
      image={
        habits[0] && (
          <img src={portrait(habits[0].agent)} alt="" className="h-full max-h-40 object-contain" />
        )
      }
    />
  )
}

type SpotsKpisProps = { spots: Spot[] }

export function SpotsKpis({ spots }: SpotsKpisProps) {
  return (
    <KpiStrip>
      {spots.map((s, i) => (
        <Kpi
          key={`${s.cell}${s.ability}${s.side}${i}`}
          label={`${capitalise(s.agent)} ${abilityTitle(s.ability).toLowerCase()}, ${sideWord(s.side)}`}
          rate={s.rounds}
          league={s.league}
          note={`Rounds with this cast, ${s.evidence === Evidence.repeats ? 'their habit' : 'repeated spot'}`}
        />
      ))}
    </KpiStrip>
  )
}

type SpotsMapBlockProps = {
  map: string
  d: SpotsOut
  points: MapPoint[]
  side: MapSide
  onSide: (s: MapSide) => void
  hover?: string
  onHover: (id?: string) => void
  pin?: string
  onPin: (id?: string) => void
}

export function SpotsMapBlock({
  map,
  d,
  points,
  side,
  onSide,
  hover,
  onHover,
  pin,
  onPin,
}: SpotsMapBlockProps) {
  return (
    <div data-attn="spots-map" className="min-w-0 [&>section]:h-full">
      <Block
        title="Where are the repeated spots?"
        sub="Where the caster stood, within 3.5 m in 3 or more rounds. Numbers match the list; red attack, teal defence, ringed: their habit"
      >
        <MapView
          map={map}
          unit={Unit.rounds}
          grid={d.grid ?? DEFAULT_GRID}
          points={points}
          side={side}
          onSide={onSide}
          hover={hover}
          onHover={onHover}
          selected={pin}
          onSelect={onPin}
          max={Math.max(1, ...d.spots.map((x) => x.rounds.x))}
        />
      </Block>
    </div>
  )
}

type SpotsListBlockProps = {
  map: string
  total: number
  list: Spot[]
  rows: Spot[]
  toggle: ReactNode
  theirs: boolean
  onTheirs: (on: boolean) => void
  agent: string[]
  onAgent: (a: string) => void
  hover?: string
  onHover: (id?: string) => void
  pin?: string
  onPin: (id?: string) => void
  remove: Removal[]
}

export function SpotsListBlock({
  map,
  total,
  list,
  rows,
  toggle,
  theirs,
  onTheirs,
  agent,
  onAgent,
  hover,
  onHover,
  pin,
  onPin,
  remove,
}: SpotsListBlockProps) {
  return (
    <div data-attn="spots-list" className="min-w-0 [&>section]:h-full">
      <Block
        title="Which abilities, and are they habits?"
        sub="Share of their rounds with the cast at that spot, against the league. Setup: more than half of the casts before 20 s. Their habit: a setup in 4 or more maps, in 80% or more of them, well above the league."
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Seg
            label="Habits"
            value={theirs ? 'y' : 'n'}
            options={
              [
                ['n', 'All spots'],
                ['y', 'Their habits only'],
              ] as const
            }
            onChange={(v) => onTheirs(v === 'y')}
          />
        </div>
        {list.length === 0 ? (
          <EmptyState
            what="No spot for these filters"
            why={`${total} spots on ${mapTitle(map)}, none matches every filter above.`}
            remove={remove}
          />
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Spots table">
            <Table className="min-w-[420px] table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-11">#</TableHead>
                  <TableHead>Ability</TableHead>
                  <TableHead className="w-[8.5rem] text-right">Their rounds</TableHead>
                  <TableHead className="w-[7.5rem] pl-2 text-right">League</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s, i) => (
                  <SpotRow
                    key={spotId(s)}
                    s={s}
                    i={i}
                    on={hover === spotId(s) || pin === spotId(s)}
                    pinned={pin === spotId(s)}
                    agentOn={agent.includes(s.agent)}
                    onHover={onHover}
                    onPin={onPin}
                    onAgent={onAgent}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {toggle}
      </Block>
    </div>
  )
}

type SpotRowProps = {
  s: Spot
  i: number
  on: boolean
  pinned: boolean
  agentOn: boolean
  onHover: (id?: string) => void
  onPin: (id?: string) => void
  onAgent: (a: string) => void
}

function SpotRow({ s, i, on, pinned, agentOn, onHover, onPin, onAgent }: SpotRowProps) {
  const id = spotId(s)
  return (
    <TableRow
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(undefined)}
      onClick={() => onPin(pinned ? undefined : id)}
      className={cn('h-11 cursor-pointer', on && 'bg-accent')}
    >
      <TableCell className="xn">
        <button
          type="button"
          aria-label={`Pin spot ${i + 1}, ${abilityTitle(s.ability)}`}
          aria-pressed={pinned}
          onClick={(e) => {
            e.stopPropagation()
            onPin(pinned ? undefined : id)
          }}
          onFocus={() => onHover(id)}
          onBlur={() => onHover(undefined)}
          className="grid min-h-11 w-full cursor-pointer place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
        >
          {i + 1}
        </button>
      </TableCell>
      <TableCell className="overflow-hidden">
        <span className="flex min-w-0 items-center gap-2">
          <SideDot side={s.side} />
          <button
            type="button"
            aria-label={`Filter by ${capitalise(s.agent)}`}
            aria-pressed={agentOn}
            onClick={(e) => {
              e.stopPropagation()
              onAgent(s.agent)
            }}
            className="grid min-h-6 min-w-6 shrink-0 cursor-pointer place-items-center rounded-md outline-offset-1 hover:ring-2 hover:ring-brand focus-visible:outline-2 focus-visible:outline-ring"
          >
            <AgentIcon name={capitalise(s.agent)} size={22} />
          </button>
          <AbilityIcon ability={s.ability} size={20} />
          <Tip tip={abilityTitle(s.ability)}>
            <span className="min-w-0 truncate">{abilityTitle(s.ability)}</span>
          </Tip>
          {s.evidence === Evidence.repeats && (
            <span className="shrink-0 whitespace-nowrap rounded-chip bg-accent-tint px-[7px] py-0.5 text-[11px] font-semibold text-accent-text">
              Their habit
            </span>
          )}
          {s.early.x * 2 > s.early.n && (
            <span className="shrink-0 text-caption text-faint">setup</span>
          )}
        </span>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right">
        <RateText rate={s.rounds} compact />
        <span className="xn"> {s.rounds.unit}</span>
      </TableCell>
      <TableCell className="whitespace-nowrap pl-2 text-right">
        <RateText rate={s.league} compact />
      </TableCell>
    </TableRow>
  )
}
