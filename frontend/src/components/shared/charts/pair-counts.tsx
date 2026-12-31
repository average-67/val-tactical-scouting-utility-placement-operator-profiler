import type { Share } from '@/api/generated'
import { useMedia } from '@/hooks/screen/use-media'
import { useAccess } from '@/lib/app/theme'
import { tipOn } from '@/lib/app/tips/tips'
import { isSmall, percentText } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import type { HalfTips } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'

export type Pair = { left: Share; right: Share }

export const NAME_CELL =
  'sticky left-0 z-10 border-r bg-[color-mix(in_oklab,var(--raised)_50%,var(--card))] px-3 font-semibold'

const ROOM_BESIDE = '(min-width: 1536px) and (hover: hover)'

export function useBeside() {
  const roomy = useMedia(ROOM_BESIDE)
  const normalText = useAccess((a) => a.size === 'normal')
  return roomy && normalText
}

type GapProps = { n: number }

const Gap = ({ n }: GapProps) => (
  <span className={cn('font-semibold', n > 0 && 'text-positive', n < 0 && 'text-negative')}>
    {n > 0 && '+'}
    {n.toLocaleString('en')}
  </span>
)

const LOOK = {
  left: {
    won: 'bg-[color-mix(in_oklab,var(--chart-1)_40%,var(--track))]',
    few: 'bg-[color-mix(in_oklab,var(--chart-1)_20%,var(--track))]',
    beside: 'right-full mr-1 items-end',
    half: 'before:left-0',
  },
  right: {
    won: 'bg-[color-mix(in_oklab,var(--chart-2)_var(--fill-right,40%),var(--track))]',
    few: 'bg-[color-mix(in_oklab,var(--chart-2)_20%,var(--track))]',
    beside: 'left-full ml-1 items-start',
    half: 'before:right-0',
  },
} as const

const isLong = (s: Share) => s.total >= 1000

type CountsProps = Pair & {
  beside: boolean
  tips?: HalfTips
  narrow?: boolean
  always?: boolean
  filled?: boolean
}

export const Counts = ({ left, right, tips, ...look }: CountsProps) => (
  <span className="inline-flex items-center gap-1 @3xl:gap-1.5">
    <Count share={left} tip={tips?.[0]} gap={left.count - right.count} side="left" {...look} />
    <span className="text-faint">×</span>
    <Count share={right} tip={tips?.[1]} gap={right.count - left.count} side="right" {...look} />
  </span>
)

type CountProps = Omit<CountsProps, 'left' | 'right' | 'tips'> & {
  share: Share
  tip?: TipCard
  gap: number
  side: keyof typeof LOOK
}

const Count = ({ share, tip, gap, side, beside, narrow, always, filled }: CountProps) => (
  <span
    {...tipOn(tip)}
    className={cn(tip && 'before:absolute before:inset-y-0 before:w-1/2', tip && LOOK[side].half)}
  >
    <span
      className={cn(
        'relative z-1 grid h-cell-sm min-w-8 place-items-center rounded-xs bg-track px-1 text-section font-medium text-muted-foreground tabular-nums',
        !narrow && '@3xl:min-w-11',
        (filled || gap > 0) && [
          'text-foreground',
          isSmall(share) && !filled ? LOOK[side].few : LOOK[side].won,
        ],
      )}
    >
      {share.count.toLocaleString('en')}
      {beside && (
        <span
          className={cn(
            'invisible absolute top-1/2 flex -translate-y-1/2 flex-col text-label leading-4 group-hover/pair:visible group-focus-visible/pair:visible',
            isLong(share)
              ? 'min-[1700px]:group-data-lit/pair:visible'
              : 'group-data-lit/pair:visible',
            LOOK[side].beside,
          )}
        >
          {!isLong(share) && <Gap n={gap} />}
          {(always || !isSmall(share)) && (
            <span className="font-normal text-muted-foreground">{percentText(share)}</span>
          )}
        </span>
      )}
    </span>
  </span>
)
