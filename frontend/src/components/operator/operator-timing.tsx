import { useState, type ReactNode } from 'react'
import { Stance, useMapsOperator, Weapon } from '@/api/generated'
import type { OperatorTimingOut, Side, SightLine } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Note, Seg } from '@/components/shared/layout'
import { TimelineStrip } from '@/components/shared/timeline-strip'
import { forwardMarks } from './operator-data'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { MapMode, MapSide } from '@/components/map/use-map-view'
import { MapArrows } from '@/components/map/map-arrows'
import { SightCones, sightId } from '@/components/map/sight-cones'
import { sideColour } from '@/components/map/mark-logic'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Share } from '@/components/shared/share'
import { cn } from '@/lib/utils'
import { angleArrows } from './operator-angles'
import { useSideSearch } from '@/components/map/use-side-search'
import { LAYERED } from '@/lib/game/weapons'
import { usePin } from '@/hooks/use-pin'
import { mapTitle, capitalise, sideWord, STANCE_LABEL } from '@/lib/text/format'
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
}

export function Timing({ team, window, map, side, weapon, against, mode }: TimingProps) {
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
  empty: ReactNode
}

const VIEWS = [
  ['angles', 'Angles they hold'],
  ['hold', 'Where they stand'],
  ['kills', 'Where they kill'],
] as const
type View = (typeof VIEWS)[number][0]

const SUB: Record<View, (gun: string) => string> = {
  angles: (gun) =>
    `From each spot they got 3 or more ${gun} kills in 2 or more series: a cone along the line of fire, wide enough for 8 in 10 of those kills, as long as their usual kill distance. The agent is the one most kills there were made on`,
  hold: () => 'Holder positions in the first 100 s of the round, heat by time spent there',
  kills: (gun) =>
    `The cells the holder stood in when they got a ${gun} kill, sized by kills. Arrows: the kills repeated from one cell to another`,
}

function PositionsBlock({
  t,
  team,
  window,
  map,
  side,
  weapon,
  against,
  empty,
}: PositionsBlockProps) {
  const gun = capitalise(weapon)
  const onSide = useSideSearch()
  const [view, setView] = useState<View>('angles')
  const [hover, setHover] = usePin([team, window, map, weapon, against, view])
  const [pin, setPin] = usePin([team, window, map, weapon, against, view])
  const kills = view === 'kills'
  const all = t ? cells(kills ? t.kills : t.layer) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points: MapPoint[] = all.map((c) => ({
    id: `${c.u},${c.v},${c.side}`,
    u: c.u,
    v: c.v,
    weight: c.count,
    of: total,
    side: c.side,
    label: kills ? `${gun} kills from here` : `${gun} holder`,
  }))
  const angles = (t?.angles ?? []).filter((a) => !side || a.side === side)
  const sights = (t?.sight_lines ?? []).filter((a) => !side || a.side === side)
  const noLayer = !LAYERED.includes(weapon) && (
    <Note>Too few {gun} rounds to place on the map; the timing below still counts them.</Note>
  )
  return (
    <Block
      title={
        map ? `Where does the ${gun} play on ${mapTitle(map)}?` : `Where does the ${gun} play?`
      }
      sub={SUB[view](gun)}
      className="h-full"
    >
      {empty ?? noLayer}
      {t && map && LAYERED.includes(weapon) && (
        <>
          <div className="mb-3">
            <Seg label="Show" value={view} options={VIEWS} onChange={setView} />
          </div>
          {view === 'angles' ? (
            sights.length === 0 ? (
              <Note>
                No spot with 3 or more {gun} kills from 2 or more series on this map in this window.
              </Note>
            ) : (
              <>
                <MapView
                  map={map}
                  unit="kills"
                  grid={t.layer.grid}
                  points={[]}
                  bare
                  layer={
                    <SightCones
                      lines={sights}
                      grid={t.layer.grid}
                      gun={gun}
                      active={hover ?? pin}
                      onPick={setPin}
                      onHover={setHover}
                    />
                  }
                  className="max-w-[720px]"
                />
                <SightList
                  lines={sights}
                  active={hover ?? pin}
                  onPick={(id) => setPin(pin === id ? undefined : id)}
                  onHover={setHover}
                />
              </>
            )
          ) : kills && total === 0 ? (
            <Note>No {gun} kill placed on this map in this window.</Note>
          ) : (
            <MapView
              key={view}
              map={map}
              unit={kills ? 'kills' : 'positions'}
              grid={t.layer.grid}
              points={points}
              mode={kills ? MapMode.dots : MapMode.heat}
              side={side ?? MapSide.both}
              onSide={onSide}
              hover={hover}
              onHover={setHover}
              selected={pin}
              onSelect={setPin}
              layer={
                kills && angles.length > 0 ? (
                  <MapArrows
                    marks={angleArrows(
                      angles,
                      t.angle_grid ?? 10,
                      (id) => id === pin,
                      (id) => setPin(pin === id ? undefined : id),
                    )}
                  />
                ) : undefined
              }
              className="max-w-[720px]"
            />
          )}
        </>
      )}
    </Block>
  )
}

type SightListProps = {
  lines: SightLine[]
  active?: string
  onPick: (id: string) => void
  onHover: (id?: string) => void
}

function SightList({ lines, active, onPick, onHover }: SightListProps) {
  return (
    <ul className="mt-3 grid gap-1 sm:grid-cols-2" aria-label="Spots">
      {lines.map((s) => {
        const id = sightId(s)
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={active === id}
              onClick={() => onPick(id)}
              onPointerEnter={() => onHover(id)}
              onPointerLeave={() => onHover(undefined)}
              onFocus={() => onHover(id)}
              onBlur={() => onHover(undefined)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-sm hover:border-brand hover:bg-accent-tint',
                active === id && 'border-brand bg-accent-tint',
              )}
            >
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ background: sideColour(s.side) }}
              />
              {s.agent && <AgentIcon name={s.agent} size={22} />}
              <span className="min-w-0 flex-1 truncate">
                {s.callout || 'Spot'}{' '}
                <span className="text-muted-foreground">on {sideWord(s.side)}</span>
              </span>
              <Share share={s.kills} unit="kills" compact />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
