import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { MAPS, mapImage } from '@/lib/game/val-assets'

// The panel behind every minimap and its floor: the catalog image is only a silhouette (the
// walkable ground is opaque, the rest clear), so it is used as a mask and tinted with the ink
// tokens, in both themes, with a thin cool outline.
export const MAP_PANEL = 'bg-(--ink-3) border border-border'

export function MapFloor({ map, className }: { map: string; className?: string }) {
  if (!MAPS.has(map))
    return (
      <span className="absolute bottom-2 left-3 text-caption text-faint">
        No minimap image for {mapTitle(map)}
      </span>
    )
  const m = `url("${mapImage(map)}")`
  return (
    <div
      role="img"
      aria-label={`${mapTitle(map)} minimap`}
      className={cn('absolute inset-0 [filter:drop-shadow(0_0_0.6px_var(--ink-8))]', className)}
    >
      <div
        className="size-full bg-(--ink-5) [[data-theme=light]_&]:bg-card"
        style={{
          maskImage: m,
          WebkitMaskImage: m,
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
        }}
      />
    </div>
  )
}
