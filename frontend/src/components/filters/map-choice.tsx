import { useNavigate } from '@tanstack/react-router'
import { useFilterValues } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { MapImageKind, mapImage } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { PhotoTile } from '@/components/shared/cards/photo-tile'

type MapChoiceProps = {
  team: string
  window?: string
  against?: string
  title: string
  first?: boolean
}

export function MapChoice({ team, window, against, title, first }: MapChoiceProps) {
  const played = ok(useFilterValues(team, { window }).data)
  const met = played?.opponents.find((o) => o.value === against)?.by_map
  const maps = (against ? met : played?.maps) ?? []
  const navigate = useNavigate()
  if (!maps.length) return null
  return (
    <Block
      mark="pin"
      title={title}
      lead={first ? 'One map opens its fights, spots and hold times.' : 'Choose a map.'}
      aside={first && 'All maps together now'}
      className={cn(first && 'glows border-brand')}
    >
      <ul
        className={cn(
          'grid gap-2',
          first
            ? 'grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))]'
            : 'grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))]',
        )}
      >
        {maps
          .toSorted((a, b) => b.games - a.games)
          .map(({ value, games }) => (
            <li key={value} className={first ? 'h-20' : 'h-24'}>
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
