import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { mapLabels } from '@/lib/game/callouts'
import { MAPS, mapImage } from '@/lib/game/val-assets'

// The panel behind every minimap and its floor: the catalog image is only a silhouette (the
// walkable ground is opaque, the rest clear), so it is used as a mask and tinted with the ink
// tokens, in both themes, with an outline for the walls and the place names on top.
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
      className={cn('absolute inset-0', className)}
    >
      <div className="size-full [filter:drop-shadow(0_0_0.5px_var(--ink-10))_drop-shadow(0_0_0.5px_var(--ink-10))]">
        <div
          className="size-full bg-(--ink-6) [[data-theme=light]_&]:bg-card"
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
      {mapLabels(map).map((l) => (
        <span
          key={`${l.text}${l.u}`}
          aria-hidden
          className={cn(
            'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap select-none',
            l.site
              ? 'font-mono text-[2rem] leading-none font-bold text-foreground/25'
              : 'text-[0.625rem] leading-none text-muted-foreground/80 max-sm:hidden',
          )}
          style={{ left: `${l.u * 100}%`, top: `${l.v * 100}%` }}
        >
          {l.text}
        </span>
      ))}
    </div>
  )
}
