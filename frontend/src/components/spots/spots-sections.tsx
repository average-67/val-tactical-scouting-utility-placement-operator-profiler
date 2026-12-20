import type { ReactNode } from 'react'
import type { Spot, SpotsOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { Block, KpiStrip, Verdict } from '@/components/shared/layout'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import type { MapSide } from '@/components/map/use-map-view'
import { Share } from '@/components/shared/share'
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

type SpotsVerdictProps = { kept: Spot[] }

export function SpotsVerdict({ kept }: SpotsVerdictProps) {
  return (
    <Verdict
      compact
      lines={spotLines(kept)}
      empty={`${kept.length} spots on this map, none with 8 or more rounds.`}
      image={
        kept[0] && (
          <img src={portrait(kept[0].agent)} alt="" className="h-full max-h-40 object-contain" />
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
          share={s.rounds}
          unit="rounds"
          league={s.league}
          note="Rounds with this cast"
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
        title="Where do their casts come from?"
        sub="Where the caster stood, within 3.5 m in 3 or more rounds. Numbers match the list; red attack, teal defence"
      >
        <MapView
          map={map}
          unit="rounds"
          grid={d.grid ?? DEFAULT_GRID}
          points={points}
          side={side}
          onSide={onSide}
          hover={hover}
          onHover={onHover}
          selected={pin}
          onSelect={onPin}
          max={Math.max(1, ...d.spots.map((x) => x.rounds.count))}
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
        title="Which abilities are cast from the same spot?"
        sub="Share of their rounds with the cast at that spot, against the league. Setup: more than half of the casts before 20 s."
      >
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
          <span className="h-px w-3 shrink-0 bg-border" aria-hidden />
          <AbilityIcon ability={s.ability} size={24} />
          <Tip tip={abilityTitle(s.ability)}>
            <span className="min-w-0 truncate">{abilityTitle(s.ability)}</span>
          </Tip>
          {s.early.count * 2 > s.early.total && (
            <span className="shrink-0 text-caption text-faint">setup</span>
          )}
          <button
            type="button"
            aria-label={`${pinned ? 'Unselect' : 'Select'} spot ${i + 1} on the map`}
            aria-pressed={pinned}
            onClick={(e) => {
              e.stopPropagation()
              onPin(pinned ? undefined : id)
            }}
            className="ml-auto shrink-0 cursor-pointer rounded-sm px-1.5 text-caption text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            On map
          </button>
        </span>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right">
        <Share share={s.rounds} unit="rounds" percent compact />
        <span className="xn"> rounds</span>
      </TableCell>
      <TableCell className="whitespace-nowrap pl-2 text-right">
        <Share share={s.league} unit="rounds" percent compact />
      </TableCell>
    </TableRow>
  )
}
