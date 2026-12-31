import { type ReactNode, useContext } from 'react'
import type { SheetMap } from '@/api/generated'
import { useMapsOperator, Weapon } from '@/api/generated'
import { MapFloor, MapNames } from '@/components/map/map-floor'
import { spread } from '@/components/map/mark-logic'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoPicture } from '@/components/shared/go'
import { CastIcon, SideDot } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { weaponImage } from '@/lib/game/val-assets'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import type { Go } from '@/lib/nav/go'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { SlotKind } from '@/lib/report/report-store'
import { operatorSpot } from '@/lib/report/sheet-picks'
import { type MeterRow, metersOf, setupKey } from '@/lib/report/sheet-rows'
import { isFaded, live } from '@/lib/stats/shapes'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { Tile, Tiles } from './report'
import { EditorCtx } from './dnd'
import { DragChip, Ed, KeptTile, SheetTitle, TileList } from './kept'
import { MapArt } from './sheet-model'

type VetoSectionProps = { maps: SheetMap[] }

type ScreenPictureProps = { go: Go; label: string; children: ReactNode }

function ScreenPicture({ go, label, children }: ScreenPictureProps) {
  const editing = useContext(EditorCtx)?.editing
  return (
    <GoPicture go={editing ? undefined : go} label={label}>
      {children}
    </GoPicture>
  )
}

export function VetoSection({ maps }: VetoSectionProps) {
  const links = useLinks()
  return (
    <div className="rp-block rp-many">
      <SheetTitle text="Map bans" />
      <Tiles>
        {maps
          .filter((m) => m.veto && live(m.veto.bans))
          .map((m) => (
            <Tile
              key={m.map}
              k={`veto:${m.map}`}
              art={<MapArt map={m.map} />}
              ban={!!m.veto?.bans.count}
              name={mapTitle(m.map)}
              drag={{ name: mapTitle(m.map), kind: SlotKind.map }}
              rate={m.veto?.bans}
              unit="series"
              link={links.map(m.map)}
            />
          ))}
      </Tiles>
    </div>
  )
}

type MapSectionProps = { m: SheetMap; team: string; window?: string }

const PRINTED_FLOOR = 234
const MARK = { w: 24, h: 24 }
const OPERATOR_MARK = { w: 50, h: 20 }
const placed = ({ x, y }: { x: number; y: number }) => ({
  left: `${(100 * x) / PRINTED_FLOOR}%`,
  top: `${(100 * y) / PRINTED_FLOOR}%`,
})

export function MapSection({ m, team, window }: MapSectionProps) {
  const links = useLinks()
  const { player } = useLineup()
  // only a map with Operator rounds has a timing layer: other maps answer 404
  const timing = useMapsOperator(
    team,
    { map: m.map, window },
    { query: { enabled: !!team && !!m.operator.hold?.count } },
  )
  const spot = operatorSpot(ok(timing.data)?.layer)
  const places = spread(
    [
      ...m.defaults.map((d) => ({ ...cellToUv(d.cell), ...MARK })),
      ...(spot ? [{ ...spot, ...OPERATOR_MARK }] : []),
    ],
    PRINTED_FLOOR,
  )
  return (
    <div className="rp-block rp-card">
      <header className="rp-cardhead">
        <span className="rp-pic">
          <MapArt map={m.map} />
        </span>
        <Ed k="title" text={mapTitle(m.map)} as="h2" go={links.map(m.map)} className="rp-name" />
        <ul className="rp-agents">
          {(m.comp?.comp ?? []).map((a) => (
            <li key={a}>
              <DragChip name={capitalise(a)}>
                <ScreenPicture go={links.agent(a, m.map)} label={capitalise(a)}>
                  <AgentIcon name={capitalise(a)} size={30} />
                </ScreenPicture>
              </DragChip>
            </li>
          ))}
        </ul>
      </header>
      <div className="rp-mapbody">
        {(m.defaults.length > 0 || spot) && (
          <div className="rp-floor">
            <MapFloor map={m.map} />
            <MapNames map={m.map} />
            {m.defaults.map((d, i) => (
              <span
                key={setupKey(d)}
                className="rp-mark"
                data-side={d.side}
                style={placed(places[i])}
              >
                <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={20} />
              </span>
            ))}
            {spot && (
              <span className="rp-opmark" style={placed(places[m.defaults.length])}>
                <img src={weaponImage(Weapon.operator)} alt="Operator" />
              </span>
            )}
          </div>
        )}
        <ul className="rp-setups">
          <TileList>
            {m.defaults.map((d) => {
              const place = d.callout ?? 'Open ground'
              return (
                <KeptTile
                  key={setupKey(d)}
                  k={setupKey(d)}
                  label={`${abilityTitle(d.ability)} at ${place}, ${sideWord(d.side)}`}
                  rate={d.rounds}
                  className="rp-setup"
                >
                  <ScreenPicture
                    go={links.ability(d.ability, m.map)}
                    label={abilityTitle(d.ability)}
                  >
                    <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={24} />
                  </ScreenPicture>
                  <span className="rp-setupname">
                    <SideDot side={d.side} />
                    <Ed k={`place:${setupKey(d)}`} text={place} />
                    <span className="rp-lab">
                      {abilityTitle(d.ability)}, {sideWord(d.side)}
                    </span>
                  </span>
                  <Share share={d.rounds} unit="rounds" compact percent />
                </KeptTile>
              )
            })}
          </TileList>
        </ul>
      </div>
      <ul className="rp-meters">
        <TileList>
          {metersOf(m).map((x) => (
            <Meter
              key={x.k}
              {...x}
              go={
                x.k === 'operator' && m.operator.main_holder
                  ? player(m.operator.main_holder, m.map)
                  : undefined
              }
            />
          ))}
        </TileList>
      </ul>
    </div>
  )
}

type MeterProps = MeterRow & { go?: Go }

function Meter({ k, label, share, go }: MeterProps) {
  return (
    <KeptTile k={k} label={label} rate={share} className="rp-meter">
      <Ed k={`label:${k}`} text={label} go={go} className="rp-lab" />
      <span className="rp-bar" aria-hidden>
        <i
          className={isFaded(share) ? 'opacity-few' : undefined}
          style={{ width: `${(100 * share.count) / share.total}%` }}
        />
      </span>
      <Share share={share} unit="rounds" compact percent />
    </KeptTile>
  )
}
