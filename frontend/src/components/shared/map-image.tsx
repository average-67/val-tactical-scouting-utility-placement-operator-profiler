import { Tip } from '@/components/shared/hint'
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
  const picture = MAPS.has(map) ? (
    <img
      src={mapImage(map, MapImageKind.list)}
      alt=""
      className="h-5 w-12 rounded-sm object-cover"
    />
  ) : undefined
  return (
    <Tip tip={{ title: mapTitle(map), picture, quiet: true }}>
      <span
        className={cn('inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)}
        style={{ width, height }}
      >
        {MAPS.has(map) && (
          <img src={mapImage(map, kind)} alt={mapTitle(map)} className="size-full object-cover" />
        )}
      </span>
    </Tip>
  )
}

/** A map as the picture of a small tile. */
export const MapArt = ({ map }: { map: string }) => (
  <img src={still(map)} alt="" className="absolute inset-0 size-full object-cover" />
)

export const MapThumb = ({ map }: { map: string }) => (
  <img
    src={mapImage(map, MapImageKind.list)}
    alt=""
    className="h-8 w-full max-w-14 rounded-sm object-cover"
  />
)
