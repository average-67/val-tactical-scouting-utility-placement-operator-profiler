import { type MapRecord, useVeto } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { MapRates } from '@/components/veto/map-rates'
import { useLinks } from '@/hooks/address/use-links'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { mapTitle } from '@/lib/text/format'

type TeamProps = { team: string; window: string }

const MAPS = 6

export function Maps({ maps }: { maps: MapRecord[] }) {
  const links = useLinks()
  return (
    <Block mark="pin" title="Rounds won by map" lead="Press a map to open it on Maps.">
      <ul className="grid h-full grid-cols-2 gap-2 @md:grid-cols-3">
        {maps.slice(0, MAPS).map((m) => (
          <li key={m.map}>
            <PhotoTile
              go={links.map(m.map)}
              tip={shareCard(mapTitle(m.map), m.rounds, {
                unit: 'rounds',
                sub: 'Rounds won',
                rows: [shareRow('Maps won', m.maps, { unit: 'maps' })],
              })}
              art={
                <img
                  src={mapImage(m.map, MapImageKind.list)}
                  alt=""
                  className="absolute inset-0 -z-10 size-full object-cover"
                />
              }
              name={mapTitle(m.map)}
              share={m.rounds}
              unit="rounds"
              bar
              className="min-h-30"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}

export function MapVeto({ team, window }: TeamProps) {
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Map bans and picks"
      lead="Press a map to open it on Maps."
      sub="Out of the series where the map was in the veto. The dark part of a ban: not the first one."
    >
      <MapRates maps={maps} />
    </Block>
  )
}
