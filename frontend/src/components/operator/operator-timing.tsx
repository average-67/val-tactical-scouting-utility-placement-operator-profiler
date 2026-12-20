import type { ReactNode } from 'react'
import { Stance, useMapsOperator, Weapon } from '@/api/generated'
import type { OperatorTimingOut, Side } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Note } from '@/components/shared/layout'
import { TimelineStrip } from '@/components/shared/timeline-strip'
import { forwardMarks } from './operator-data'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { LAYERED } from '@/lib/game/weapons'
import { usePin } from '@/hooks/use-pin'
import { mapTitle, capitalise, STANCE_LABEL } from '@/lib/text/format'
import { isSmall } from '@/lib/stats/shapes'
import { cells } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'

const STANCE_HINT = {
  forward: 'Holder forward',
  held_back: 'Holder held back',
  none: 'No position',
} as const

type TimingProps = {
  team: string
  window?: string
  map?: string
  side?: Side
  weapon: Weapon
  against?: string
  mode: 'map' | 'timing'
  chosen?: boolean
}

export function Timing({ team, window, map, side, weapon, against, mode, chosen }: TimingProps) {
  const q = useMapsOperator(
    team,
    { map: map ?? '', window, weapon, opponent: against },
    { query: { enabled: !!team && !!map } },
  )
  const gun = capitalise(weapon)
  const t = ok(q.data)
  const empty = !map ? (
    <Note>Choose a map.</Note>
  ) : q.data && q.data.status !== 200 ? (
    <Note>No {gun} positions on this map in this window.</Note>
  ) : null
  if (mode === 'timing') return <TimingBlock t={t} map={map} weapon={weapon} empty={empty} />
  return (
    <PositionsBlock
      t={t}
      team={team}
      window={window}
      map={map}
      side={side}
      weapon={weapon}
      against={against}
      chosen={chosen}
      empty={empty}
    />
  )
}

type TimingBlockProps = {
  t?: OperatorTimingOut
  map?: string
  weapon: Weapon
  empty: ReactNode
}

function TimingBlock({ t, map, weapon, empty }: TimingBlockProps) {
  const fwd = weapon === Weapon.odin ? 'set-up spot' : 'forward'
  return (
    <Block
      title="When is the holder forward?"
      sub={`${map ? mapTitle(map) : ''}: share of rounds the holder stood past the nearest plant site toward the attackers, by time after the buy phase; the tick marks half`}
    >
      {empty}
      {t && (
        <TimelineStrip
          axis="round"
          unit="rounds"
          title="Windows after the buy phase, marked at their middle"
          marks={forwardMarks(t, fwd)}
        />
      )}
      {t && (
        <div className="mt-3 border-t border-border pt-3">
          <BarList
            refName="half"
            items={t.windows.map((w) => ({
              key: String(w.start_s),
              label: isSmall(w.rate)
                ? 'few rounds'
                : w.stance === Stance.forward
                  ? fwd
                  : STANCE_LABEL[w.stance],
              share: w.rate,
              ref: 50,
              hint: `${isSmall(w.rate) ? 'Few rounds' : w.stance === Stance.forward && weapon === Weapon.odin ? 'Holder on a set-up spot' : STANCE_HINT[w.stance]}. `,
              icon: (
                <span className="w-[4.5rem] shrink-0 text-muted-foreground">
                  {w.start_s}–{w.end_s} s
                </span>
              ),
            }))}
          />
        </div>
      )}
    </Block>
  )
}

type PositionsBlockProps = {
  t?: OperatorTimingOut
  team: string
  window?: string
  map?: string
  side?: Side
  weapon: Weapon
  against?: string
  chosen?: boolean
  empty: ReactNode
}

function PositionsBlock({
  t,
  team,
  window,
  map,
  side,
  weapon,
  against,
  chosen,
  empty,
}: PositionsBlockProps) {
  const gun = capitalise(weapon)
  const onSide = useSideSearch()
  const [hover, setHover] = usePin([team, window, map, weapon, against])
  const [pin, setPin] = usePin([team, window, map, weapon, against])
  const all = t ? cells(t.layer) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points: MapPoint[] = all.map((c) => ({
    id: `${c.u},${c.v},${c.side}`,
    u: c.u,
    v: c.v,
    weight: c.count,
    of: total,
    side: c.side,
    label: `${gun} holder`,
  }))
  const noLayer = !LAYERED.includes(weapon) && (
    <Note>Too few {gun} rounds to place on the map; the timing below still counts them.</Note>
  )
  return (
    <Block
      title={
        map ? `Where does the ${gun} stand on ${mapTitle(map)}?` : `Where does the ${gun} stand?`
      }
      sub={`${map && !chosen ? 'Their most held map. The numbers on this page count all maps. ' : ''}Holder positions in the first 100 s of the round, cells with 8 or more positions; pick a map in the filters or in the list below`}
      className="h-full"
    >
      {empty ?? noLayer}
      {t && map && LAYERED.includes(weapon) && (
        <MapView
          map={map}
          unit="positions"
          grid={t.layer.grid}
          points={points}
          defaultMode="heat"
          side={side ?? MapSide.both}
          onSide={onSide}
          hover={hover}
          onHover={setHover}
          selected={pin}
          onSelect={setPin}
          className="max-w-[720px]"
        />
      )}
    </Block>
  )
}
