import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { type MapLabel, mapLabels, type Taken } from '@/lib/game/callouts'
import { MAPS, mapImage } from '@/lib/game/val-assets'

export const MAP_PANEL = 'floor'

export function MapFloor({ map, className }: { map: string; className?: string }) {
  if (!MAPS.has(map))
    return (
      <span className="absolute bottom-2 left-3 text-caption text-faint">
        No minimap image for {mapTitle(map)}
      </span>
    )
  return (
    <PixelPicture
      src={mapImage(map)}
      alt={`${mapTitle(map)} minimap`}
      className={cn(
        'absolute inset-0 size-full [filter:brightness(0.62)_drop-shadow(0_0_1px_rgb(255_255_255/0.75))] in-data-[theme=light]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)] [.paper_&]:[filter:invert(1)_hue-rotate(180deg)_brightness(1.7)] [[data-sheet=dark]_.paper_&]:[filter:brightness(0.42)_contrast(1.15)] [:is(.rp-pic,.stage)_&]:[filter:brightness(0.62)_drop-shadow(0_0_1px_rgb(255_255_255/0.75))]!',
        className,
      )}
    />
  )
}

type MapNamesProps = {
  map: string
  taken?: Taken[]
  counts?: Map<string, string>
  width?: number
  shows?: (box: Taken) => boolean
}

const SPAWN: Record<string, string> = {
  'Attacker spawn': 'bg-side-1',
  'Defender spawn': 'bg-side-2',
}
export const PLATE = 'rounded-xs bg-background/80 px-1 text-mark whitespace-nowrap'

const Site = ({ l }: { l: MapLabel }) => (
  <span className="absolute -translate-x-1/2 -translate-y-1/2" style={at(l)}>
    <span className="font-heading text-[clamp(1.4rem,6.5cqw,2.4rem)] leading-none font-bold text-foreground">
      {l.text}
    </span>
    {l.count ? (
      <span
        className={cn(
          PLATE,
          'absolute left-1/2 -translate-x-1/2 font-semibold text-foreground',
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
      className="absolute size-1 -translate-x-1/2 -translate-y-1/2 bg-foreground/80 ring-1 ring-background/70 @max-[24rem]:hidden"
      style={at(l.at)}
    />
    <span
      className={cn(
        PLATE,
        'absolute -translate-x-1/2 -translate-y-1/2 text-foreground/90 @max-[24rem]:hidden',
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

export const MapNames = ({ map, taken, counts, width, shows }: MapNamesProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 @container select-none">
    {mapLabels(map, taken, counts, width)
      .filter((l) => !shows || shows(l.box))
      .map((l) =>
        l.site ? <Site key={`${l.text}${l.u}`} l={l} /> : <Place key={`${l.text}${l.u}`} l={l} />,
      )}
  </div>
)
