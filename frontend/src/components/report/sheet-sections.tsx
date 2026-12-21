import { Side, Weapon, useMapsOperator, type SheetFinding, type SheetMap } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { MapImageKind, weaponImage } from '@/lib/game/val-assets'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { findingKey } from '@/lib/report/csv'
import { SlotKind } from '@/lib/report/report-store'
import { operatorSpot } from '@/lib/report/sheet-picks'
import { live } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import { Tile, Tiles, Topic } from './report'
import { DragChip, Ed, Kept, KeptTile, TileList } from './report-editor'
import { BIG_MAP } from './sheet-size'

type VetoSectionProps = { maps: SheetMap[] }

export function VetoSection({ maps }: VetoSectionProps) {
  return (
    <div className="rp-block">
      <Ed k="title" text="Their veto: share of series a map is banned" as="h2" className="rp-h2" />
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
                    picked <Share share={m.veto.picks} unit="series" percent compact />
                  </>
                ) : undefined
              }
              rate={m.veto?.bans}
              unit="series"
            />
          ))}
      </Tiles>
    </div>
  )
}

type MapsSectionProps = { maps: SheetMap[]; team: string; window?: string }

export function MapsSection({ maps, team, window }: MapsSectionProps) {
  return (
    <Topic page title="Maps: their comp, our setups, the Operator">
      <p className="rp-legend">
        <span className="flex items-center gap-1.5">
          <SideDot side={Side.attacker} />
          attack setup
        </span>
        <span className="flex items-center gap-1.5">
          <SideDot side={Side.defender} />
          defence setup
        </span>
        <span>ring: where the Operator is held</span>
      </p>
      <ul>
        {maps.map((m) => (
          <MapRow key={m.map} m={m} team={team} window={window} />
        ))}
      </ul>
    </Topic>
  )
}

type MapRowProps = { m: SheetMap; team: string; window?: string }

function MapRow({ m, team, window }: MapRowProps) {
  // only a map with Operator rounds has a timing layer: other maps answer 404
  const timing = useMapsOperator(
    team,
    { map: m.map, window },
    { query: { enabled: !!team && !!m.operator.hold?.count } },
  )
  const layer = ok(timing.data)?.layer
  const spot = operatorSpot(layer)
  const hold = m.operator.hold
  return (
    <Kept corner k={`map:${m.map}`} className="rp-maprow">
      <div className="rp-mapname">
        <MapImage map={m.map} width={100} height={60} />
        <span>{mapTitle(m.map)}</span>
      </div>
      <div>
        <ul className="rp-agents">
          {!m.comp?.comp?.length ? (
            <li className="text-faint">no comp yet</li>
          ) : (
            m.comp.comp.map((a) => (
              <li key={a}>
                <DragChip name={capitalise(a)}>
                  <AgentIcon name={capitalise(a)} size={44} />
                </DragChip>
              </li>
            ))
          )}
        </ul>
        <ul className="rp-setups">
          {m.defaults.slice(0, 2).map((d, i) => (
            <li key={`${d.cell}${d.ability}${d.side}${i}`}>
              <SideDot side={d.side} />
              <AbilityIcon ability={d.ability} size={24} />
              <span>{abilityTitle(d.ability)}</span>
              <Share share={d.rounds} unit="rounds" percent />
            </li>
          ))}
        </ul>
      </div>
      <div className="rp-op">
        <div
          className="rp-mini"
          role="img"
          aria-label={`${mapTitle(m.map)} minimap: ${m.defaults.length} setup spots${spot ? ', Operator spot ringed' : ''}`}
        >
          <MapImage map={m.map} kind={MapImageKind.map} width={98} height={98} />
          {m.defaults.map((d, i) => (
            <span
              key={`${d.cell}${d.ability}${d.side}${i}`}
              className="rp-dot"
              style={{
                left: `${cellToUv(d.cell).u * 100}%`,
                top: `${cellToUv(d.cell).v * 100}%`,
                background: d.side === Side.attacker ? 'var(--side-1)' : 'var(--side-2)',
              }}
            />
          ))}
          {spot && (
            <span
              className="rp-ring"
              style={{ left: `${spot.u * 100}%`, top: `${spot.v * 100}%` }}
            />
          )}
        </div>
        <div>
          <img src={weaponImage(Weapon.operator)} alt="Operator" className="rp-opimg h-4 w-auto" />
          <strong>{m.operator.main_holder ?? 'Nobody'}</strong>
          {hold && <Share share={hold} unit="rounds" percent />}
        </div>
      </div>
    </Kept>
  )
}

type FindingsSectionProps = { findings: SheetFinding[] }

/** One page per map: what the data says about it, as plain counts. Each line can be kept off or moved; reset puts back the suggested set and order. */
export function FindingsSection({ findings }: FindingsSectionProps) {
  const maps = [...new Set(findings.map((f) => f.map))]
  return (
    <div className="rp-maps">
      {maps.map((m) => (
        <section key={m} className="rp-topic rp-page rp-map" aria-label={`${mapTitle(m)} findings`}>
          <Ed
            k={`title:${m}`}
            text={`${mapTitle(m)}: what the data shows`}
            as="h2"
            className="rp-h2"
          />
          <ul className="rp-findings">
            <TileList>
              {findings
                .filter((f) => f.map === m)
                .map((f) => (
                  <KeptTile
                    key={findingKey(f)}
                    k={findingKey(f)}
                    label={f.label}
                    rate={f}
                    className="rp-finding"
                  >
                    <Ed k={`label:${findingKey(f)}`} text={f.label} />
                    <Share share={f} unit="" />
                  </KeptTile>
                ))}
            </TileList>
          </ul>
        </section>
      ))}
    </div>
  )
}
