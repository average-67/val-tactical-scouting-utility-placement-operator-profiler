import { useState } from 'react'
import { Side } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { MapView } from '@/components/map/map-view'
import { Bento, Tile } from '@/components/shared/bento'
import { HeatCell } from '@/components/shared/heat-cell'
import { AbilityIcon, Gun, RoleIcon, SideDot } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { PairTable } from '@/components/shared/pair-table'
import { PlaceList } from '@/components/shared/place-list'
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
import { gamesLine, tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { picture, ROWS, UNIT } from './sample'
import { Spec, useSample } from './spec'

const MAP = 'haven'
const PLACES = [
  ['A Long', 31],
  ['C Long', 18],
  ['Garage', 12],
  ['Mid Courtyard', 7],
] as const
const BUYS = ['Pistol', 'Force', 'Full'] as const

/** The parts only this game has. */
export function GameKit() {
  const of = useSample()
  const [lit, setLit] = useState<string>()
  const places = PLACES.flatMap(([name, count]) => {
    const at = calloutUv(MAP, name)
    return at ? [{ name, share: of([count, 68]), ...at }] : []
  })
  return (
    <Bento page="design-game">
      <Tile id="map" span={4}>
        <Spec
          mark="pin"
          title="Where on the map?"
          part="MapView"
          use="Up to ten places. The list beside it lights the same one."
        >
          <MapView
            map={MAP}
            unit="holds"
            hover={lit}
            onHover={setLit}
            points={places
              .filter((p) => p.share.count > 0)
              .map((p) => ({
                id: p.name,
                label: p.name,
                u: p.u,
                v: p.v,
                weight: p.share.count,
                rate: p.share,
                side: Side.defender,
              }))}
          />
        </Spec>
      </Tile>
      <Tile id="places" span={4}>
        <Spec
          mark="scope"
          title="Which place most?"
          part="PlaceList"
          use="The words for a map, in the same order as its marks."
        >
          <PlaceList
            unit="holds"
            active={lit}
            onHover={setLit}
            rows={places.map((p) => ({
              id: p.name,
              name: p.name,
              share: p.share,
              side: 'defence',
            }))}
          />
        </Spec>
      </Tile>
      <Tile id="heat" span={4}>
        <Spec
          mark="scope"
          title="How long, everywhere?"
          part="HeatMap"
          use="Many small counts. Bigger and deeper is more."
        >
          <HeatMap
            map={MAP}
            unit="seconds"
            active={lit}
            onHover={setLit}
            cells={places.map((p) => ({ u: p.u, v: p.v, count: p.share.count, place: p.name }))}
          />
        </Spec>
      </Tile>
      <Tile id="duels" span={7}>
        <Spec
          mark="crosshair"
          title="Who wins against whom?"
          part="PairTable"
          use="Two line-ups against each other. The row and the column light up."
        >
          <PairTable
            caption="Example duels"
            corner={[
              <TeamBadge key="us" slug="cloud9" tag="C9" className="size-7" />,
              <TeamBadge key="them" slug="design-sample" tag="AT" className="size-7" />,
            ]}
            rows={ROWS.map((r) => ({ name: r.name, agent: r.name.toLowerCase() }))}
            cols={ROWS.map((r) => ({ name: r.name, agent: r.name.toLowerCase() }))}
            pairOf={(row, col) => {
              const n = 9 + ((row.length * 7 + col.length * 5) % 12)
              const won = Math.round(n * 0.55)
              const left = of([won, n])
              const right = { count: left.total - left.count, total: left.total }
              return { left, right, tip: tip(`${row} against ${col}`, gamesLine(left, 'duels')) }
            }}
          />
        </Spec>
      </Tile>
      <Tile id="counts" span={5}>
        <Spec
          mark="credits"
          title="How often in each case?"
          part="HeatCell"
          use="Small counts to scan by colour. An empty tile is zero."
        >
          <Table label="Example by buy">
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                {BUYS.map((b) => (
                  <TableHead key={b}>{b}</TableHead>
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
                      <TableCell key={b}>
                        <HeatCell
                          sm
                          share={share}
                          tip={tip(`${r.name}, ${b}`, gamesLine(share, UNIT))}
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
      </Tile>
      <Tile id="pictures" span={12}>
        <Spec
          mark="flash"
          title="Agents, abilities, guns and maps"
          part="AgentIcon, AbilityIcon, RoleIcon, Gun, SideDot, MapImage"
          use="Always with the name, or the name when you point at it."
        >
          <div className="grid items-center gap-6 @3xl:grid-cols-[auto_auto_1fr]">
            <ul className="grid gap-3">
              {ROWS.slice(0, 4).map((r) => (
                <li key={r.name} className="flex items-center gap-3">
                  {picture(r.name, 44)}
                  <span className="w-16">{r.name}</span>
                  <RoleIcon agent={r.name.toLowerCase()} size={22} />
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
                <Gun weapon="operator" width={120} />
                <Gun weapon="vandal" width={90} />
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
            <ul className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
              {['ascent', 'haven', 'lotus', 'split'].map((m) => (
                <li key={m} className="grid gap-1.5 text-label">
                  <MapImage map={m} width={150} height={84} />
                  {mapTitle(m)}
                </li>
              ))}
            </ul>
          </div>
        </Spec>
      </Tile>
    </Bento>
  )
}
