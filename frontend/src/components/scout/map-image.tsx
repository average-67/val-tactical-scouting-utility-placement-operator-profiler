import { mapTitle } from '@/lib/format'
import { cn } from '@/lib/utils'

// shortcut: only the maps extracted from the catalog have images; abyss, corrode and summit show a plain tile.
const HAVE = new Set('ascent bind breeze fracture haven icebox lotus pearl split sunset'.split(' '))

/** Catalog list image at data size (rows) or minimap kind. */
export function MapImage({ map, kind = 'list', width = 56, height = 24, className }: { map: string; kind?: 'list' | 'map'; width?: number; height?: number; className?: string }) {
  return (
    <span className={cn('inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)} style={{ width, height }} title={mapTitle(map)}>
      {HAVE.has(map) && <img src={`/val/${kind}-${map}.webp`} alt={mapTitle(map)} className="size-full object-cover" />}
    </span>
  )
}
