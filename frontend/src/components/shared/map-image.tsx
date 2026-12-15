import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { MAPS, mapImage } from '@/lib/game/val-assets'

export function MapImage({
  map,
  kind = 'list',
  width = 56,
  height = 24,
  className,
}: {
  map: string
  kind?: 'list' | 'map'
  width?: number
  height?: number
  className?: string
}) {
  return (
    <span
      className={cn('inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)}
      style={{ width, height }}
      title={mapTitle(map)}
    >
      {MAPS.has(map) && (
        <img src={mapImage(map, kind)} alt={mapTitle(map)} className="size-full object-cover" />
      )}
    </span>
  )
}
