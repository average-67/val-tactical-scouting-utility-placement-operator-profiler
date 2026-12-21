import type { SheetMap, Share as ShareValue } from '@/api/generated'
import { useMapsOperator, Weapon } from '@/api/generated'
import { MapFloor, MapNames } from '@/components/map/map-floor'
import { AgentIcon } from '@/components/shared/agent-icon'
import { CastIcon, SideDot } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { weaponImage } from '@/lib/game/val-assets'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { SlotKind } from '@/lib/report/report-store'
import { operatorSpot } from '@/lib/report/sheet-picks'
import { live } from '@/lib/stats/shapes'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { Tile, Tiles } from './report'
import { DragChip, Ed, KeptTile, TileList } from './report-editor'
import { BIG_MAP } from './sheet-size'

type VetoSectionProps = { maps: SheetMap[] }

export function VetoSection({ maps }: VetoSectionProps) {
  return (
    <div className="rp-block">
      <Ed k="title" text="Map bans" as="h2" className="rp-h2" />
      <Tiles>
        {maps
          .filter((m) => m.veto && live(m.veto.bans))
          .map((m) => (
            <Tile
              key={m.map}
              k={`veto:${m.map}`}
              icon={<MapImage map={m.map} {...BIG_MAP} />}
              name={mapTitle(m.map)}
              drag={{ name: mapTitle(m.map), kind: SlotKind.map }}
              sub={
                m.veto && live(m.veto.picks) ? (
                  <>
                    picked <Share share={m.veto.picks} unit="series" compact />
                  </>
                ) : undefined
              }
              rate={m.veto?.bans}
              unit="banned"
            />
          ))}
      </Tiles>
    </div>
  )
}

type MapSectionProps = { m: SheetMap; team: string; window?: string }

const setupKey = (d: SheetMap['defaults'][number]) => `${d.cell}${d.agent}${d.ability}${d.side}`

// One map on one card: who they field, where their setups stand, how often, and the rounds that swing it.
export function MapSection({ m, team, window }: MapSectionProps) {
  // only a map with Operator rounds has a timing layer: other maps answer 404
  const timing = useMapsOperator(
    team,
    { map: m.map, window },
    { query: { enabled: !!team && !!m.operator.hold?.count } },
  )
  const spot = operatorSpot(ok(timing.data)?.layer)
  return (
    <div className="rp-block rp-card">
      <header className="rp-cardhead">
        <MapImage map={m.map} width={76} height={34} />
        <Ed k="title" text={mapTitle(m.map)} as="h2" className="rp-name" />
        <ul className="rp-agents">
          {(m.comp?.comp ?? []).map((a) => (
            <li key={a}>
              <DragChip name={capitalise(a)}>
                <AgentIcon name={capitalise(a)} size={30} />
              </DragChip>
            </li>
          ))}
        </ul>
      </header>
      <div className="rp-mapbody">
        <div className="rp-floor">
          <MapFloor map={m.map} />
          <MapNames map={m.map} />
          {m.defaults.map((d) => {
            const at = cellToUv(d.cell)
            return (
              <span
                key={setupKey(d)}
                className="rp-mark"
                data-side={d.side}
                style={{ left: `${at.u * 100}%`, top: `${at.v * 100}%` }}
              >
                <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={20} />
              </span>
            )
          })}
          {spot && (
            <span
              className="rp-opmark"
              style={{ left: `${spot.u * 100}%`, top: `${spot.v * 100}%` }}
            >
              <img src={weaponImage(Weapon.operator)} alt="Operator" />
            </span>
          )}
        </div>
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
                  <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={24} />
                  <span className="rp-setupname">
                    <SideDot side={d.side} />
                    <Ed k={`place:${setupKey(d)}`} text={place} />
                    <span className="rp-lab">{sideWord(d.side)}</span>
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
          <Meter
            k="operator"
            label={m.operator.main_holder ? `Operator, ${m.operator.main_holder}` : 'Operator'}
            share={m.operator.hold}
          />
          <Meter k="pistol" label="Pistols won" share={m.pistol.rate} />
          <Meter k="plant" label="Post-plant won" share={m.post_plant.rate} />
        </TileList>
      </ul>
    </div>
  )
}

function Meter({ k, label, share }: { k: string; label: string; share?: ShareValue | null }) {
  if (!live(share)) return null
  return (
    <KeptTile k={k} label={label} rate={share} className="rp-meter">
      <Ed k={`label:${k}`} text={label} className="rp-lab" />
      <span className="rp-bar" aria-hidden>
        <i style={{ width: `${(100 * share.count) / share.total}%` }} />
      </span>
      <Share share={share} unit="rounds" compact percent />
    </KeptTile>
  )
}
