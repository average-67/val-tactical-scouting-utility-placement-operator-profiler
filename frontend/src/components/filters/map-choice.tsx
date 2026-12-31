import { useNavigate } from '@tanstack/react-router'
import { useFilterValues } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { MapImageKind, mapImage } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { PhotoTile } from '@/components/shared/cards/photo-tile'

type MapChoiceProps = { team: string; window?: string; against?: string; title: string }

export function MapChoice({ team, window, against, title }: MapChoiceProps) {
  const played = ok(useFilterValues(team, { window }).data)
  const met = played?.opponents.find((o) => o.value === against)?.by_map
  const maps = (against ? met : played?.maps) ?? []
  const navigate = useNavigate()
  if (!maps.length) return null
  return (
    <Block mark="pin" title={title} lead="Choose a map.">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-2">
        {maps
          .toSorted((a, b) => b.games - a.games)
          .map(({ value, games }) => (
            <li key={value} className="h-24">
              <PhotoTile
                art={
                  <img
                    src={mapImage(value, MapImageKind.list)}
                    alt=""
                    className="absolute inset-0 -z-10 size-full object-cover"
                  />
                }
                name={mapTitle(value)}
                note={unitCount(games)}
                onPick={() =>
                  navigate({
                    to: '.',
                    search: (s) => ({ ...s, map: value }),
                    resetScroll: false,
                  })
                }
              />
            </li>
          ))}
      </ul>
    </Block>
  )
}
