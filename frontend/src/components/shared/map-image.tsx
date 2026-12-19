import { Tip } from '@/components/shared/hint'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { MAPS, mapImage } from '@/lib/game/val-assets'

type MapImageProps = {
  map: string
  kind?: 'list' | 'map'
  width?: number
  height?: number
  className?: string
}

export function MapImage({
  map,
  kind = 'list',
  width = 56,
  height = 24,
  className,
}: MapImageProps) {
  return (
    <Tip tip={mapTitle(map)}>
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
