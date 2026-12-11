import { mapTitle } from '@/lib/format'
import { cn } from '@/lib/utils'
import { MAPS } from '@/lib/val-assets'


/** Catalog list image at data size (rows) or minimap kind. */
export function MapImage({ map, kind = 'list', width = 56, height = 24, className }: { map: string; kind?: 'list' | 'map'; width?: number; height?: number; className?: string }) {
  return (
    <span className={cn('inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)} style={{ width, height }} title={mapTitle(map)}>
      {MAPS.has(map) && <img src={`/val/${kind}-${map}.webp`} alt={mapTitle(map)} className="size-full object-cover" />}
    </span>
  )
}
