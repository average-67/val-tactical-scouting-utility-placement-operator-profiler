import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { fraction, isSmall, percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { ShareBar } from './bars'

type PhotoTileProps = {
  /** fills the tile: `absolute inset-0 -z-10 size-full object-cover` */
  art: ReactNode
  above?: ReactNode
  name: string
  note?: ReactNode
  share?: Share
  bar?: boolean
  tip?: string
  /** the page it opens, or what a press does; with neither it is a picture */
  go?: Go
  onPick?: () => void
  className?: string
}

/** A thing as its picture, with its one share on it: a map, an agent, a champion. */
export function PhotoTile(props: PhotoTileProps) {
  const { art, above, name, note, share, bar, tip, go, onPick, className } = props
  const look = cn(
    'relative isolate grid h-full w-full content-end overflow-hidden rounded-lg bg-black p-3 text-left text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)] focus-visible:outline-2 focus-visible:outline-ring',
    (go || onPick) && 'press no-underline!',
    className,
  )
  const inner = (
    <>
      {art}
      <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/45 via-45% to-transparent" />
      {above && <span className="text-caption text-white/80">{above}</span>}
      <span className="truncate font-semibold">{name}</span>
      {note && <span className="text-caption text-white/80">{note}</span>}
      {share && (
        <span className="flex flex-wrap items-baseline gap-x-2">
          {!isSmall(share) && (
            <span className="min-w-12 font-label text-xl leading-6 font-bold">
              {percentText(share)}
            </span>
          )}
          <span className="text-caption text-white/80 tabular-nums">{fraction(share)}</span>
        </span>
      )}
      {share && bar && <ShareBar share={share} sm className="mt-1.5 bg-white/25" />}
    </>
  )
  if (go)
    return (
      <Link {...go} data-tip={tip} className={look}>
        {inner}
      </Link>
    )
  if (onPick)
    return (
      <button type="button" data-tip={tip} onClick={onPick} className={look}>
        {inner}
      </button>
    )
  return (
    <span data-tip={tip} className={look}>
      {inner}
    </span>
  )
}
