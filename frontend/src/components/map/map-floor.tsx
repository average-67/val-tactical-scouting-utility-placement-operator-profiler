import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { type MapLabel, mapLabels, type Taken } from '@/lib/game/callouts'
import { MAPS, mapImage } from '@/lib/game/val-assets'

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
        'absolute inset-0 size-full object-contain [filter:brightness(0.62)_drop-shadow(0_0_1px_rgb(255_255_255/0.75))] [[data-theme=light]_&]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)] [.paper_&]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)] [[data-sheet=dark]_.paper_&]:[filter:brightness(0.42)_contrast(1.15)]',
        className,
      )}
    />
  )
}

type MapNamesProps = {
  map: string
  taken?: Taken[]
  /** Share at a place, the biggest first. */
  counts?: Map<string, string>
  width?: number
  shows?: (box: Taken) => boolean
}

const SPAWN: Record<string, string> = {
  'Attacker spawn': 'bg-side-1',
  'Defender spawn': 'bg-side-2',
}
const PLATE = 'rounded-xs bg-background/75 px-1 leading-[1.35]'

const Site = ({ l }: { l: MapLabel }) => (
  <span className="absolute -translate-x-1/2 -translate-y-1/2" style={at(l)}>
    <span className="font-heading text-[clamp(1.4rem,6.5cqw,2.4rem)] leading-none font-bold text-foreground/90">
      {l.text}
    </span>
    {l.count ? (
      <span
        className={cn(
          PLATE,
          'absolute left-1/2 -translate-x-1/2 text-caption font-semibold text-foreground',
          l.countOver ? 'bottom-full' : 'top-full',
        )}
      >
        {l.count}
      </span>
    ) : null}
  </span>
)

const Place = ({ l }: { l: MapLabel }) => (
  <>
    <span
      className="absolute size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/80 ring-1 ring-background/70 @max-[24rem]:hidden"
      style={at(l.at)}
    />
    <span
      className={cn(
        PLATE,
        'absolute -translate-x-1/2 -translate-y-1/2 text-mark whitespace-nowrap text-foreground/90 @max-[24rem]:hidden',
        l.count && 'font-semibold text-foreground',
        SPAWN[l.text] && 'font-semibold',
      )}
      style={at(l)}
    >
      {SPAWN[l.text] && <span className={cn('mr-1 inline-block size-2', SPAWN[l.text])} />}
      {l.text}
      {l.count ? ` ${l.count}` : ''}
    </span>
  </>
)

const at = ({ u, v }: { u: number; v: number }) => ({ left: `${u * 100}%`, top: `${v * 100}%` })

/** Place names as on the game's own map: a dot at the place with its name, a big letter on a site. */
export const MapNames = ({ map, taken, counts, width, shows }: MapNamesProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 @container select-none">
    {mapLabels(map, taken, counts, width)
      .filter((l) => !shows || shows(l.box))
      .map((l) =>
        l.site ? <Site key={`${l.text}${l.u}`} l={l} /> : <Place key={`${l.text}${l.u}`} l={l} />,
      )}
  </div>
)
