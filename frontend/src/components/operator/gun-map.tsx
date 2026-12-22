import { type ReactNode, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { FightKind, Side, useMapsFights, useMapsOperator, Weapon } from '@/api/generated'
import type { FightCell, FightsLayer, OperatorTimingOut, SightLine } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { SIDE_OPTIONS } from '@/components/map/side-options'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'
import { BarList } from '@/components/shared/bars'
import { Gun, GunFace } from '@/components/shared/icons'
import { Block, Note, Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { PlaceList } from '@/components/shared/place-list'
import { useFloor } from '@/hooks/use-floor'
import { gunReach } from '@/lib/game/guns'
import { heatCells, heatPlaces } from '@/lib/map/heat'
import { cells as layerCells } from '@/lib/map/layer'
import { sightReach } from '@/lib/map/reach'
import { LAYERED } from '@/lib/game/weapons'
import { ok } from '@/lib/query/api'
import { isSmall } from '@/lib/stats/shapes'
import { capitalise, mapTitle, STANCE_LABEL } from '@/lib/text/format'
import { fightId, fightMarks, fightPoint, gunKills, gunsAt, type GunUse } from './fights-data'
import { GunCard } from './gun-card'
import { windowLayers } from './operator-data'

const ALL = 'all'
const View = { hold: 'hold', heat: 'heat', aim: 'aim', kill: 'kill', death: 'death' } as const
type View = (typeof View)[keyof typeof View]

const FIGHTS: readonly (readonly [View, string])[] = [
  [View.kill, 'Kills from'],
  [View.death, 'Died at'],
]
const AIM: readonly [View, string] = [View.aim, 'Where they aim']
const HOLD: readonly [View, string][] = [
  [View.hold, 'Where they wait'],
  [View.heat, 'Time spent'],
]
const READ: Record<View, string> = {
  [View.aim]:
    'Each cone is what they see from a spot they killed from. The dot is their usual kill.',
  [View.hold]: 'Where the holder stands on defence. Pick a time in the round.',
  [View.heat]: 'Brighter: they spend more of the round there with this gun.',
  [View.kill]: 'Where they stood when they got the kill.',
  [View.death]: 'Where they stood when they were killed.',
}
const layeredGun = (gun: string) => LAYERED.find((w) => w === gun)
const FEW = 10
const shown = (k: GunUse) => k.kills >= FEW || layeredGun(k.gun) !== undefined
const PAIR = 'mt-4 grid items-start gap-(--g) lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'

type GunMapProps = {
  team: string
  map: string
  window?: string
  against?: string
  side?: Side
  weapon: Weapon
  thin: boolean
}

export function GunMapBlock({ team, map, window, against, side, weapon, thin }: GunMapProps) {
  const navigate = useNavigate()
  const onSide = useSideSearch()
  const [other, setOther] = useState<string>()
  const [asked, setView] = useState<View>()
  const on = <T extends { side: Side }>(x: T) => !side || x.side === side
  const fq = useMapsFights(team, { map, window, opponent: against })
  const fights = ok(fq.data)
  const cells = fights?.cells ?? []
  const kills = gunKills(cells)
  const gun = other ?? (thin ? (kills[0]?.gun ?? ALL) : weapon)
  const layered = layeredGun(gun)
  const tq = useMapsOperator(
    team,
    { map, window, weapon: layered ?? weapon, opponent: against },
    { query: { enabled: !!layered } },
  )
  const timing = ok(tq.data)
  const pick = (g: string) => {
    setOther(g)
    setView(undefined)
    const held = Object.values(Weapon).find((w) => w === g)
    if (held)
      void navigate({
        to: '.',
        replace: true,
        search: (x) => ({ ...x, weapon: held === Weapon.operator ? undefined : held }),
      })
  }
  const lines = (fights?.sight_lines ?? []).filter((l) => l.weapon === gun && on(l))
  const views = [...(lines.length ? [AIM] : []), ...(layered ? HOLD : []), ...FIGHTS]
  const view = views.find(([v]) => v === asked)?.[0] ?? views[0][0]
  const source = view === View.hold || view === View.heat ? tq : fq
  return (
    <Block
      title={`Where do they fight on ${mapTitle(map)}?`}
      sub="A spot is drawn after 3 kills from it. The view stops where a wall stops the eye."
      lead="Pick a gun, then what to show."
    >
      <PickTiles
        label="Guns"
        value={gun}
        onPick={pick}
        tiles={[
          { key: ALL, name: 'All guns', image: <Gun weapon="vandal" width={76} /> },
          ...kills.filter(shown).map((k) => ({
            key: k.gun,
            name: capitalise(k.gun),
            image: <Gun weapon={k.gun} width={76} />,
            note: `${k.kills} kills${k.by ? `, ${k.by.player}` : ''}`,
            tip: k.by && `${k.by.player} makes most of them, on ${capitalise(k.by.agent)}`,
          })),
        ]}
      />
      {gun !== ALL && (
        <GunCard
          gun={gun}
          side={side}
          by={kills.find((k) => k.gun === gun)?.by}
          ranges={(fights?.ranges ?? []).filter((r) => r.weapon === gun && on(r))}
        />
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Seg label="Show" value={view} options={views} onChange={setView} />
        <Seg label="Side" value={side ?? MapSide.both} options={SIDE_OPTIONS} onChange={onSide} />
      </div>
      <p className="mt-3 text-muted-foreground">{READ[view]}</p>
      {source.isPending ? (
        <Skeleton role="status" className="mt-4 h-[420px]" aria-label="Loading" />
      ) : !ok(source.data) ? (
        <FailedNote res={source.data} />
      ) : (
        <GunView
          view={view}
          map={map}
          gun={gun}
          side={side}
          fights={fights}
          timing={timing}
          lines={lines}
        />
      )}
    </Block>
  )
}

type GunViewProps = {
  view: View
  map: string
  gun: string
  side?: Side
  fights?: FightsLayer
  timing?: OperatorTimingOut
  lines: SightLine[]
}

function GunView({ view, map, gun, side, fights, timing, lines }: GunViewProps) {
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

// an empty view keeps its map, so the page does not jump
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
        active={hover}
        onHover={setHover}
        rows={marks.map((c) => {
          const guns = pick.weapon ? [] : gunsAt(cells, c).slice(0, 3)
          return {
            id: fightId(c),
            name: c.callout ?? 'Open ground',
            side: c.side,
            share: c.count,
            icon: c.by[0] && (
              <GunFace
                agent={capitalise(c.by[0].agent)}
                weapon={pick.weapon ?? guns[0]?.weapon ?? undefined}
                size={36}
              />
            ),
            player: c.by[0] && `${c.by[0].player} ${c.by[0].count}`,
            what: c.by
              .slice(1)
              .map((b) => `${b.player} ${b.count}`)
              .join(', '),
            note: guns.length > 0 && (
              <span className="flex items-center gap-3">
                {guns.map((g) => (
                  <span key={g.weapon} className="flex items-center gap-1">
                    <Gun weapon={g.weapon!} width={34} />
                    {g.count.count}
                  </span>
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
        percent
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
  const [at, setAt] = useState(Math.max(first, 0))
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
        <p className="mb-1 text-label text-muted-foreground">Rounds they stood forward, by time</p>
        <BarList
          refName="half"
          hl={String(at)}
          onPick={(k) => setAt(Number(k))}
          items={t.windows.map((w, i) => ({
            key: String(i),
            icon: <span className="w-16 shrink-0 font-medium">{parts[i].label}</span>,
            label: (
              <span className="text-muted-foreground">
                {isSmall(w.rate) ? 'few rounds' : STANCE_LABEL[w.stance]}
              </span>
            ),
            share: w.rate,
            ref: 50,
          }))}
        />
        <p className="mt-4 mb-1 text-label text-muted-foreground">
          Where they stand, {part.label}, of all defence rounds
        </p>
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
  const [pin, setPin] = useState<string>()
  const lines = [...own].sort((a, b) => b.kills.count - a.kills.count).slice(0, ANGLES)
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
          active={active}
          pinned={pin}
          onHover={setHover}
          onPick={(id) => setPin(pin === id ? undefined : id)}
          rows={lines.map((l) => ({
            id: sightId(l),
            name: l.callout || 'Open ground',
            side: l.side,
            share: l.kills,
            icon: l.agent && <GunFace agent={capitalise(l.agent)} weapon={gun} size={36} />,
            player: l.player,
            what: `usually ${Math.round(l.reach / metre)} m away`,
            note: `${l.series} series`,
          }))}
        />
      </div>
    </div>
  )
}
