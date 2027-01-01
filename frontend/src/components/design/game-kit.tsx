import { useState } from 'react'
import { HabitKey, Side } from '@/api/generated'
import { habitFill } from '@/components/habits/call-art'
import { HabitMark } from '@/components/habits/habit-board'
import { HeatMap } from '@/components/map/heat/heat-map'
import { MapCrop } from '@/components/map/map-crop'
import { MapView } from '@/components/map/map-view'
import { PairBars } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { HeatCell } from '@/components/shared/charts/heat-cell'
import {
  AbilityIcon,
  CastIcon,
  Gun,
  GunFace,
  RoleIcon,
  SideDot,
} from '@/components/shared/pictures/icons'
import { MapImage } from '@/components/shared/pictures/map-image'
import { PairTable } from '@/components/shared/charts/pair-table'
import { PlaceList } from '@/components/shared/cards/place-list'
import { TeamBadge } from '@/components/teams/team-badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { calloutUv } from '@/lib/game/callouts'
import { shareCard } from '@/lib/stats/tip-cards'
import { mapTitle } from '@/lib/text/format'
import { picture, ROWS, UNIT, WHO } from './sample'
import { Spec, useSample } from './spec'

const MAP = 'haven'
const PLACES = [
  ['A Long', 31],
  ['C Long', 18],
  ['Garage', 12],
  ['Mid Courtyard', 7],
] as const
const BUYS = [
  { name: 'Pistol', heat: 'var(--kind-recon)' },
  { name: 'Force', heat: 'var(--kind-flash)' },
  { name: 'Full', heat: 'var(--kind-smoke)' },
] as const
const HABITS = [
  { key: HabitKey.pace, label: 'Early first kill' },
  { key: HabitKey.post_plant, label: 'Won after planting' },
  { key: HabitKey.trade, label: 'Deaths traded' },
  { key: HabitKey.light_buy, label: 'Light buy' },
] as const
const CASTS = [
  { agent: 'jett', ability: 'tailwind' },
  { agent: 'omen', ability: 'paranoia' },
  { agent: 'sova', ability: 'recon-bolt' },
  { agent: 'killjoy', ability: 'turret' },
] as const

function usePlaces() {
  const of = useSample()
  return PLACES.flatMap(([name, count]) => {
    const at = calloutUv(MAP, name)
    return at ? [{ name, share: of([count, 68]), ...at }] : []
  })
}

type Lit = { lit?: string; setLit: (id?: string) => void }

function Marks({ lit, setLit }: Lit) {
  const places = usePlaces()
  return (
    <Spec
      mark="pin"
      title="Where on the map?"
      part="MapView, PlaceList"
      use="A mark is a face with what it used and the player. The list beside it lights the same one."
    >
      <div className="grid items-start gap-(--g) @xl:grid-cols-2">
        <MapView
          map={MAP}
          unit="rounds"
          hover={lit}
          onHover={setLit}
          quiet
          points={places
            .filter((p) => p.share.count > 0)
            .map((p, i) => ({
              id: p.name,
              label: p.name,
              u: p.u,
              v: p.v,
              weight: p.share.count,
              rate: p.share,
              side: Side.defender,
              ...CASTS[i],
              tag: WHO.player,
            }))}
        />
        <PlaceList
          unit="rounds"
          active={lit}
          onHover={setLit}
          rows={places.map((p, i) => ({
            id: p.name,
            name: p.name,
            share: p.share,
            side: Side.defender,
            icon: <CastIcon {...CASTS[i]!} size={32} />,
            league: { count: 90 - i * 20, total: 420 },
            ...(p.share.total > 0 && { player: WHO.player, what: 'usually at 12 s' }),
          }))}
        />
      </div>
    </Spec>
  )
}

function Heat({ lit, setLit }: Lit) {
  const places = usePlaces()
  return (
    <Spec
      mark="scope"
      title="How long, everywhere?"
      part="HeatMap, HeatLegend"
      use="Many small counts. Bigger and deeper is more."
    >
      <HeatMap
        map={MAP}
        unit="seconds"
        active={lit}
        onHover={setLit}
        cells={places.map((p) => ({
          u: p.u,
          v: p.v,
          count: p.share.count,
          place: p.name,
        }))}
      />
    </Spec>
  )
}

function Duels() {
  const of = useSample()
  return (
    <Spec
      mark="crosshair"
      title="Who wins against whom?"
      part="PairTable"
      use="Two line-ups against each other. The row and the column light up. Empty boxes: no data yet."
    >
      <PairTable
        caption="Example duels"
        corner={[
          <TeamBadge key="us" slug="cloud9" tag="C9" className="size-7" />,
          <TeamBadge key="them" slug="Atlas" tag="AT" className="size-7" />,
        ]}
        rows={ROWS.map((r) => ({
          name: r.name,
          agent: r.name.toLowerCase(),
        }))}
        cols={ROWS.map((r) => ({
          name: r.name,
          agent: r.name.toLowerCase(),
        }))}
        pairOf={(row, col) => {
          const n = 9 + ((row.length * 7 + col.length * 5) % 12)
          const at = ROWS.findIndex((r) => r.name === row) + ROWS.findIndex((r) => r.name === col)
          if (at === 7) return undefined
          const won = Math.round(n * (at % 2 ? 0.3 : 0.7))
          const left = of([won, n])
          const right = {
            count: left.total - left.count,
            total: left.total,
          }
          return {
            left,
            right,
            tips: [
              shareCard(`${row} against ${col}`, left, { unit: 'duels' }),
              shareCard(`${col} against ${row}`, right, { unit: 'duels' }),
            ],
          }
        }}
      />
    </Spec>
  )
}

function Habits() {
  const of = useSample()
  return (
    <Spec
      mark="crosshair"
      title="Whose habit is it?"
      part="HabitMark, PairBars"
      use="A row has the colour of its sign, here and on the habit board. The other team is grey."
    >
      <PairBars
        unit={UNIT}
        names={['This team', 'The other team']}
        items={HABITS.map((h, i) => ({
          ...h,
          icon: <HabitMark of={h.key} />,
          fill: habitFill(h.key),
          a: of(ROWS[i]!.own),
          b: of(ROWS[i]!.other),
        }))}
      />
    </Spec>
  )
}

function Counts() {
  const of = useSample()
  return (
    <Spec
      mark="credits"
      title="How often in each case?"
      part="HeatCell"
      use="Small counts to scan by colour, one for each column. An empty tile is zero."
    >
      <Table label="Example by buy">
        <TableHeader>
          <TableRow>
            <TableHead>Player</TableHead>
            {BUYS.map((b) => (
              <TableHead key={b.name}>{b.name}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((r, i) => (
            <TableRow key={r.name}>
              <TableCell>
                <span className="flex items-center gap-2">
                  {picture(r.name, 28)}
                  {r.name}
                </span>
              </TableCell>
              {BUYS.map((b, j) => {
                const share = of([(i * 3 + j * 5) % 8, 24])
                return (
                  <TableCell key={b.name}>
                    <HeatCell
                      share={share}
                      heat={b.heat}
                      tip={shareCard(`${r.name}, ${b.name}`, share, {
                        unit: UNIT,
                      })}
                      depth={share.count / 8}
                    />
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Spec>
  )
}

function Casts() {
  const places = usePlaces()
  return (
    <Spec
      mark="flash"
      title="Who used it, and with what?"
      part="CastIcon, GunFace, MapCrop"
      use="A face with its ability or gun, and a piece of the map with the mark."
    >
      <div className="grid gap-4">
        <span className="flex flex-wrap items-center gap-5">
          {CASTS.map((c) => (
            <CastIcon key={c.agent} {...c} size={40} />
          ))}
          <GunFace agent="jett" weapon="operator" size={40} />
          <GunFace agent="omen" weapon="vandal" size={40} />
        </span>
        <div className="relative h-56 overflow-hidden rounded-md">
          {places[0] && (
            <MapCrop
              map={MAP}
              points={[
                {
                  id: places[0].name,
                  label: places[0].name,
                  u: places[0].u,
                  v: places[0].v,
                  weight: 1,
                  side: Side.defender,
                  ...CASTS[2],
                  tag: WHO.player,
                },
              ]}
            />
          )}
        </div>
      </div>
    </Spec>
  )
}

const Pictures = () => (
  <Spec
    mark="flash"
    title="Agents, abilities, guns and maps"
    part="AgentIcon, AbilityIcon, RoleIcon, Gun, SideDot, MapImage"
    use="Always with the name, or the name when you point at it."
  >
    <div className="grid items-center gap-6 @xl:grid-cols-[auto_1fr]">
      <ul className="grid gap-3">
        {ROWS.slice(0, 4).map((r) => (
          <li key={r.name} className="flex items-center gap-3">
            {picture(r.name, 44)}
            <span className="w-16">{r.name}</span>
            <RoleIcon agent={r.name.toLowerCase()} size={24} />
          </li>
        ))}
      </ul>
      <div className="grid gap-4">
        <span className="flex items-center gap-4">
          {['recon-bolt', 'paranoia', 'turret', 'tailwind'].map((a) => (
            <AbilityIcon key={a} ability={a} size={32} />
          ))}
        </span>
        <span className="flex items-center gap-6">
          <Gun weapon="operator" width={96} />
          <Gun weapon="vandal" width={96} />
        </span>
        <span className="flex gap-6">
          <span className="flex items-center gap-2">
            <SideDot side="attacker" /> Attack
          </span>
          <span className="flex items-center gap-2">
            <SideDot side="defender" /> Defence
          </span>
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-3 @xl:col-span-2 @xl:grid-cols-4">
        {['ascent', 'haven', 'lotus', 'split'].map((m) => (
          <li key={m} className="grid gap-1.5 text-label">
            <MapImage map={m} className="!h-auto !w-full aspect-video" />
            {mapTitle(m)}
          </li>
        ))}
      </ul>
    </div>
  </Spec>
)

export function GameKit() {
  const [lit, setLit] = useState<string>()
  return (
    <Bento page="design-game">
      <Tile id="map" span={8}>
        <Marks lit={lit} setLit={setLit} />
      </Tile>
      <Tile id="heat" span={4}>
        <Heat lit={lit} setLit={setLit} />
      </Tile>
      <Tile id="duels" span={7}>
        <Duels />
      </Tile>
      <Tile id="counts" span={5}>
        <Counts />
      </Tile>
      <Tile id="habits" span={12}>
        <Habits />
      </Tile>
      <Tile id="casts" span={4}>
        <Casts />
      </Tile>
      <Tile id="pictures" span={8}>
        <Pictures />
      </Tile>
    </Bento>
  )
}
