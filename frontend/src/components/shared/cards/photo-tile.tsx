import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips/tips'
import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { percentText, xOfN } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { ShareBar } from '@/components/shared/charts/bars'
import { GoLink, GoSign } from '@/components/shared/layout/go'
import { withCounts } from '@/components/shared/charts/share'

type PhotoTileProps = {
  art: ReactNode
  plain?: boolean
  above?: ReactNode
  name: ReactNode
  note?: ReactNode
  share?: Share
  unit?: string
  bar?: boolean
  value?: ReactNode
  sample?: ReactNode
  tip?: TipData
  go?: Go
  onPick?: () => void
  on?: boolean
  className?: string
}

const LOOK =
  'relative isolate grid h-full w-full content-end overflow-hidden rounded-md border p-3 text-left focus-visible:outline-2 focus-visible:outline-ring'
const PHOTO =
  'bg-black text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)] [--accent-text:var(--accent-photo)] [--bar:var(--accent-photo)] [--track:rgb(255_255_255/0.25)] [--muted-foreground:rgb(255_255_255/0.8)]'
const SHADE = 'bg-linear-to-t from-black/90 via-black/65 via-[calc(100%-1.5rem)] to-transparent'

type PhotoFigureProps = Pick<PhotoTileProps, 'value' | 'sample'> & { counted?: string }

const PhotoFigure = ({ value, sample, counted }: PhotoFigureProps) =>
  value && (
    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span data-count={counted} className="min-w-12 font-label text-kpi-sm font-bold">
        {value}
      </span>
      {sample && (
        <span className={cn('text-caption text-muted-foreground', counted && 'count')}>
          {sample}
        </span>
      )}
    </span>
  )

export function PhotoTile(props: PhotoTileProps) {
  const { art, plain, above, name, note, share, unit, bar, tip, go, onPick, on, className } = props
  const value = props.value ?? (share && percentText(share))
  const counted = props.sample || !share ? undefined : xOfN(share, unit)
  const sample = props.sample ?? counted
  const look = cn(LOOK, plain ? 'bg-raised' : PHOTO)
  const inner = (
    <>
      {art}
      <span className={cn('-m-3 grid p-3 pt-6', !plain && SHADE)}>
        {above && <span className="text-caption text-muted-foreground">{above}</span>}
        <span className="leading-5 font-semibold break-words">
          <GoLink go={go} whole>
            {name}
            {go && <GoSign />}
          </GoLink>
        </span>
        {note && <span className="text-caption text-muted-foreground">{withCounts(note)}</span>}
        <PhotoFigure value={value} sample={sample} counted={counted} />
        {share && bar && (
          <ShareBar share={share} sm className={cn('mt-1.5', !plain && 'bg-white/25')} />
        )}
      </span>
    </>
  )
  if (onPick)
    return (
      <button
        type="button"
        aria-pressed={!!on}
        {...tipOn(tip)}
        onClick={onPick}
        className={cn(look, 'press lift', className)}
      >
        {inner}
      </button>
    )
  return (
    <div
      {...tipOn(tip)}
      tabIndex={tip && !go ? 0 : undefined}
      aria-current={on || undefined}
      className={cn(
        look,
        on ? 'border-brand' : 'border-transparent',
        go && 'turns hover:border-brand',
        className,
      )}
    >
      {inner}
    </div>
  )
}
