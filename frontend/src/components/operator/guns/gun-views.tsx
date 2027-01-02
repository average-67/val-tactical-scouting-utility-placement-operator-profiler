import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Fragment, type ReactNode, useState } from 'react'
import {
  FightKind,
  Side,
  type FightCell,
  type FightsLayer,
  type MapLayer,
  type OperatorTimingOut,
  type PositionsOut,
  type SightLine,
} from '@/api/generated'
import { HeatMap } from '@/components/map/heat/heat-map'
import { MapView } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { BarList } from '@/components/shared/charts/bars'
import { GoPicture } from '@/components/shared/layout/go'
import { Gun, GunFace } from '@/components/shared/pictures/icons'
import { Note, Seg, SubHead } from '@/components/shared/layout/block'
import { PlayerName } from '@/components/shared/layout/names'
import { Share } from '@/components/shared/charts/share'
import { PlaceList } from '@/components/shared/cards/place-list'
import { useFloor } from '@/hooks/data/use-floor'
import { useLinks } from '@/hooks/address/use-links'
import { useChoice } from '@/hooks/address/use-pick'
import { gunReach } from '@/lib/game/weapons/guns'
import { heatCells, heatFaces } from '@/lib/map/heat'
import { cells as layerCells } from '@/lib/map/layer'
import { sightReach } from '@/lib/map/reach'
import { isSmall } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { fightId, fightMarks, fightPoint, gunsAt } from '@/components/operator/fights-data'
import { ALL, View } from './use-gun-map'

const PAIR = 'mt-4 map-pair'

type GunViewProps = {
  view: View
  map: string
  gun: string
  side?: Side
  fights?: FightsLayer
  timing?: OperatorTimingOut
  stood?: PositionsOut
  lines: SightLine[]
}

export function GunView({ view, map, gun, side, fights, timing, stood, lines }: GunViewProps) {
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
  if (!stood) return <Empty map={map}>Where they stand is not known here.</Empty>
  return <Stand map={map} gun={gun} side={side} layer={stood.layer} timing={timing} />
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
        points={marks.map((c) => fightPoint(cells, c))}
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

const ANY = 'any'
const FACES = 5

type ForwardProps = { t: OperatorTimingOut; when: string; onPick: (when: string) => void }

const Forward = ({ t, when, onPick }: ForwardProps) => (
  <div className="mt-6">
    <SubHead>Defence rounds they stood forward, by time</SubHead>
    <BarList
      stacked
      hl={when}
      onPick={onPick}
      items={t.windows.map((w, i) => ({
        key: String(i),
        name: `${w.start_s} → ${w.end_s}\u00a0s`,
        text: <Share share={w.rate} unit="rounds" percent compact />,
        label: (
          <>
            <span className="font-medium whitespace-nowrap">
              {w.start_s} → {w.end_s}&nbsp;s
            </span>
            {isSmall(w.rate) && <span className="ml-1 text-muted-foreground"> few rounds</span>}
          </>
        ),
        share: w.rate,
      }))}
    />
  </div>
)

type StandProps = {
  map: string
  gun: string
  side?: Side
  layer: MapLayer
  timing?: OperatorTimingOut
}

function Stand({ map, gun, side, layer, timing }: StandProps) {
  const [hover, setHover] = useState<string>()
  const times: [string, string][] = [
    [ANY, 'All'],
    ...layer.names.window!.map((w, i): [string, string] => [
      String(i),
      `${w.replace('-', ' → ')}\u00a0s`,
    ]),
  ]
  const [when, setWhen] = useChoice('when', times)
  const rows = layerCells(layer).filter((c) => when === ANY || String(c.window) === when)
  const weapon = gun === ALL ? undefined : gun
  const faces = heatFaces(map, rows).map((f) => ({ ...f, weapon }))
  return (
    <>
      <Seg label="When" value={when} options={times} onChange={setWhen} />
      {rows.length === 0 ? (
        <Empty map={map}>Nobody held it here in these rounds.</Empty>
      ) : (
        <div className={PAIR}>
          <HeatMap
            map={map}
            cells={heatCells(rows)}
            faces={faces.slice(0, FACES)}
            unit="seconds"
            active={hover}
            onHover={setHover}
          />
          <div className="min-w-0">
            <PlaceList
              unit="seconds"
              map={map}
              active={hover}
              onHover={setHover}
              rows={(timing ? faces.slice(0, FACES) : faces).map((f) => ({
                id: f.id,
                name: f.label,
                side: f.side,
                share: f.rate,
                icon: f.agent && <GunFace agent={f.agent} weapon={weapon} size={40} />,
                player: f.tag,
              }))}
            />
            {timing && side !== Side.attacker && (
              <Forward t={timing} when={when} onPick={setWhen} />
            )}
          </div>
        </div>
      )}
    </>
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
