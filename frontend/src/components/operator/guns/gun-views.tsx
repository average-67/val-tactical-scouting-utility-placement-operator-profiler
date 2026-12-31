import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Fragment, type ReactNode, useState } from 'react'
import { FightKind, Side } from '@/api/generated'
import type { FightCell, FightsLayer, OperatorTimingOut, SightLine } from '@/api/generated'
import { HeatMap } from '@/components/map/heat/heat-map'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { BarList } from '@/components/shared/charts/bars'
import { GoPicture } from '@/components/shared/layout/go'
import { Gun, GunFace } from '@/components/shared/pictures/icons'
import { Note, SubHead } from '@/components/shared/layout/block'
import { PlayerName } from '@/components/shared/layout/names'
import { Share } from '@/components/shared/charts/share'
import { PlaceList } from '@/components/shared/cards/place-list'
import { useFloor } from '@/hooks/data/use-floor'
import { useLinks } from '@/hooks/address/use-links'
import { usePick } from '@/hooks/address/use-pick'
import { gunReach } from '@/lib/game/weapons/guns'
import { heatCells, heatPlaces } from '@/lib/map/heat'
import { cells as layerCells } from '@/lib/map/layer'
import { sightReach } from '@/lib/map/reach'
import { isSmall } from '@/lib/stats/shapes'
import { capitalise, STANCE_LABEL } from '@/lib/text/format'
import { fightId, fightMarks, fightPoint, gunsAt } from '@/components/operator/fights-data'
import { windowLayers } from '@/components/operator/operator-data'
import { ALL, View } from './use-gun-map'

const PAIR = 'mt-4 grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'

type GunViewProps = {
  view: View
  map: string
  gun: string
  side?: Side
  fights?: FightsLayer
  timing?: OperatorTimingOut
  lines: SightLine[]
}

export function GunView({ view, map, gun, side, fights, timing, lines }: GunViewProps) {
  if (view === View.kill || view === View.death)
    return (
      <Fights
        key={`${gun}${view}${side}`}
        map={map}
        cells={fights?.cells ?? []}
        pick={{
          side,
          kind: view === View.kill ? FightKind.kill : FightKind.death,
          weapon: gun === ALL ? undefined : gun,
        }}
      />
    )
  if (view === View.aim)
    return <Angles key={`${gun}${side}`} map={map} metre={fights!.metre} own={lines} gun={gun} />
  if (!timing)
    return <Empty map={map}>No {capitalise(gun)} rounds on this map in this window.</Empty>
  if (view === View.heat) return <Heat map={map} t={timing} gun={gun} side={side} />
  return <Holds key={`${gun}${side}`} map={map} t={timing} gun={gun} side={side} />
}

const Empty = ({ map, children }: { map: string; children: ReactNode }) => (
  <div className={PAIR}>
    <MapView map={map} points={[]} unit="rounds" quiet />
    <Note>{children}</Note>
  </div>
)

type FightsProps = {
  map: string
  cells: FightCell[]
  pick: { side?: Side; kind: FightKind; weapon?: string }
}

function Fights({ map, cells, pick }: FightsProps) {
  const [hover, setHover] = useState<string>()
  const links = useLinks()
  const noun = pick.kind === FightKind.kill ? 'kills' : 'deaths'
  const marks = fightMarks(cells, pick)
  if (marks.length === 0) return <Empty map={map}>No {noun} recorded here.</Empty>
  return (
    <div className={PAIR}>
      <MapView
        map={map}
        points={marks.map((c) =>
          pick.weapon ? { ...fightPoint(cells, c), weapon: undefined } : fightPoint(cells, c),
        )}
        unit={noun}
        limit={marks.length}
        quiet
        hover={hover}
        onHover={setHover}
      />
      <PlaceList
        unit={noun}
        map={map}
        active={hover}
        onHover={setHover}
        rows={marks.map((c) => {
          const guns = pick.weapon ? [] : gunsAt(cells, c).slice(0, 3)
          const others = c.by.slice(1)
          return {
            id: fightId(c),
            name: c.callout ?? 'Open ground',
            side: c.side,
            share: c.count,
            icon: c.by[0] && (
              <GunFace
                agent={capitalise(c.by[0].agent)}
                weapon={pick.weapon ?? guns[0]?.weapon ?? undefined}
                size={40}
              />
            ),
            player: c.by[0]?.player,
            what:
              others.length > 0 &&
              others.map((b, i) => (
                <Fragment key={b.player}>
                  {i > 0 && ', '}
                  <PlayerFlag handle={b.player} />
                  <PlayerName name={b.player} map={map} />
                </Fragment>
              )),
            note: guns.length > 0 && (
              <span className="flex items-center gap-3">
                {guns.map((g) => (
                  <GoPicture
                    key={g.weapon}
                    go={links.gun(g.weapon!, map)}
                    label={capitalise(g.weapon!)}
                  >
                    <Gun weapon={g.weapon!} width={32} />
                  </GoPicture>
                ))}
              </span>
            ),
          }
        })}
      />
    </div>
  )
}

type LayerProps = { map: string; t: OperatorTimingOut; gun: string; side?: Side }

function Heat({ map, t, gun, side }: LayerProps) {
  const [hover, setHover] = useState<string>()
  const cells = heatCells(layerCells(t.layer).filter((c) => !side || c.side === side))
  if (cells.length === 0)
    return <Empty map={map}>Too few {capitalise(gun)} rounds to draw a heatmap.</Empty>
  return (
    <div className={PAIR}>
      <HeatMap map={map} cells={cells} unit="seconds" active={hover} onHover={setHover} />
      <PlaceList
        unit="seconds"
        active={hover}
        onHover={setHover}
        rows={heatPlaces(map, cells).map((p) => ({ id: p.name, side, ...p }))}
      />
    </div>
  )
}

function Holds({ map, t, gun, side }: LayerProps) {
  const [hover, setHover] = useState<string>()
  const parts = windowLayers(t)
  const first = parts.findIndex((p) => p.cells.length > 0)
  const { pick, setPick } = usePick('when')
  const at = parts[Number(pick)] ? Number(pick) : Math.max(first, 0)
  if (side === Side.attacker || first < 0)
    return (
      <Empty map={map}>
        {side === Side.attacker
          ? `They hold the ${capitalise(gun)} too rarely on attack to place it. "Kills from" shows where they used it.`
          : `Too few ${capitalise(gun)} rounds on defence here.`}
      </Empty>
    )
  const part = parts[at]
  const points: MapPoint[] = part.cells.map((c) => ({ ...c, side: Side.defender, weapon: gun }))
  return (
    <div className={PAIR}>
      <MapView map={map} points={points} unit="rounds" quiet hover={hover} onHover={setHover} />
      <div className="min-w-0">
        <SubHead>Rounds they stood forward, by time</SubHead>
        <BarList
          stacked
          refName="half"
          hl={String(at)}
          onPick={setPick}
          items={t.windows.map((w, i) => ({
            key: String(i),
            name: parts[i].label,
            text: <Share share={w.rate} unit="rounds" percent compact />,
            icon: <span className="w-20 shrink-0 font-medium">{parts[i].label}</span>,
            label: (
              <span className="text-muted-foreground">
                {isSmall(w.rate) ? 'few rounds' : STANCE_LABEL[w.stance]}
              </span>
            ),
            share: w.rate,
            ref: 50,
          }))}
        />
        <div className="mt-4">
          <SubHead>
            Where they stand, <span className="whitespace-nowrap">{part.label}</span>, of all
            defence rounds
          </SubHead>
        </div>
        <PlaceList
          unit="rounds"
          active={hover}
          onHover={setHover}
          rows={points.map((p) => ({
            id: p.id,
            name: p.label,
            side: Side.defender,
            share: p.rate!,
          }))}
        />
      </div>
    </div>
  )
}

const ANGLES = 8

const sightId = (l: SightLine) => `${l.side}|${l.cell}`

type AnglesProps = {
  map: string
  metre: number
  own: SightLine[]
  gun: string
}

function Angles({ map, metre, own, gun }: AnglesProps) {
  const [hover, setHover] = useState<string>()
  const [picked, setPin] = useState<string>()
  const lines = [...own].sort((a, b) => b.kills.count - a.kills.count).slice(0, ANGLES)
  const pin = lines.find((l) => sightId(l) === picked) && picked
  const active = hover ?? pin
  const floor = useFloor(map)
  const reaches = lines.map((l) => sightReach(sightId(l), l, { floor, metre }, gunReach(gun)))
  return (
    <div className={PAIR}>
      <MapView
        map={map}
        unit="kills"
        limit={lines.length}
        points={lines.map((l, i) => ({
          id: sightId(l),
          u: reaches[i].u,
          v: reaches[i].v,
          weight: l.kills.count,
          side: l.side,
          agent: l.agent || undefined,
          tag: l.player || undefined,
          label: l.callout || 'Open ground',
          rate: l.kills,
        }))}
        quiet
        hover={hover}
        onHover={setHover}
        selected={pin}
        onSelect={setPin}
        layer={
          <ReachLayer
            reaches={reaches}
            active={active}
            onHover={setHover}
            onPick={(id) => setPin(pin === id ? undefined : id)}
          />
        }
      />
      <div className="min-w-0">
        <PlaceList
          unit="kills"
          map={map}
          active={active}
          pinned={pin}
          onHover={setHover}
          onPick={(id) => setPin(pin === id ? undefined : id)}
          rows={lines.map((l) => ({
            id: sightId(l),
            name: l.callout || 'Open ground',
            side: l.side,
            share: l.kills,
            icon: l.agent && <GunFace agent={capitalise(l.agent)} weapon={gun} size={40} />,
            player: l.player,
            what: `usually ${Math.round(l.reach / metre)} m away`,
            note: `${l.series} series`,
          }))}
        />
      </div>
    </div>
  )
}
