import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { mapLabels, type Taken } from '@/lib/game/callouts'
import { MAPS, mapImage } from '@/lib/game/val-assets'

// The panel behind every minimap and its floor: the catalog image as it is, with its boxes, low
// walls and bomb sites, dimmed (or inverted on light) so the marks stand out.
export const MAP_PANEL = 'bg-background'

export function MapFloor({ map, className }: { map: string; className?: string }) {
  if (!MAPS.has(map))
    return (
      <span className="absolute bottom-2 left-3 text-caption text-faint">
        No minimap image for {mapTitle(map)}
      </span>
    )
  return (
    <img
      src={mapImage(map)}
      alt={`${mapTitle(map)} minimap`}
      draggable={false}
      className={cn(
        'absolute inset-0 size-full object-contain [filter:brightness(0.42)_contrast(1.15)] [[data-theme=light]_&]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)] [.paper_&]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)]',
        className,
      )}
    />
  )
}

type MapNamesProps = {
  map: string
  // the marks the names keep clear of
  taken?: Taken[]
  // how much happened at a place: its number is printed with its name
  counts?: Map<string, number>
}

const HALO = {
  textShadow:
    '0 0 3px var(--background), 0 0 3px var(--background), 0 0 2px var(--background), 0 0 1px var(--background)',
}

// The names of the places, over whatever is drawn on the floor.
export const MapNames = ({ map, taken, counts }: MapNamesProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 @container select-none">
    {mapLabels(map, taken, counts).map((l) => (
      <span
        key={`${l.text}${l.u}`}
        className={cn(
          'absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap',
          l.site
            ? 'font-heading text-[2rem] leading-none font-bold text-foreground/35'
            : 'text-[clamp(9.5px,1.9cqw,12px)] leading-none @max-[24rem]:hidden',
          !l.site && (l.count ? 'font-semibold text-foreground' : 'text-muted-foreground'),
        )}
        style={{ left: `${l.u * 100}%`, top: `${l.v * 100}%`, ...(l.site ? {} : HALO) }}
      >
        {l.text}
        {l.count && !l.site ? ` ${l.count}` : ''}
        {l.count && l.site ? (
          <span
            className="absolute top-full left-1/2 -translate-x-1/2 text-[0.6875rem] font-semibold text-foreground"
            style={HALO}
          >
            {l.count}
          </span>
        ) : null}
      </span>
    ))}
  </div>
)
