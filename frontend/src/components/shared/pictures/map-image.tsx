import { Tip } from '@/components/shared/tips/hint'
import { rem } from '@/lib/app/grow'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { still } from '@/lib/game/head-art'
import { MAPS, MapImageKind, mapImage } from '@/lib/game/val-assets'

type MapImageProps = {
  map: string
  kind?: MapImageKind
  width?: number
  height?: number
  className?: string
}

export function MapImage({
  map,
  kind = MapImageKind.list,
  width = 56,
  height = 24,
  className,
}: MapImageProps) {
  return (
    <Tip tip={{ title: mapTitle(map), quiet: true }}>
      <span
        className={cn('inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)}
        style={{ width: rem(width), height: rem(height) }}
      >
        {MAPS.has(map) && (
          <img src={mapImage(map, kind)} alt={mapTitle(map)} className="size-full object-cover" />
        )}
      </span>
    </Tip>
  )
}

export const MapArt = ({ map }: { map: string }) => (
  <img
    src={still(map)}
    alt=""
    className="turn absolute inset-0 size-full object-cover [--by:0deg]"
  />
)

export const MapThumb = ({ map }: { map: string }) => (
  <img
    src={mapImage(map, MapImageKind.list)}
    alt=""
    className="h-8 w-full max-w-14 rounded-sm object-cover"
  />
)
