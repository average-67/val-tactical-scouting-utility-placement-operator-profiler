import type { Share } from '@/api/generated'
import { withLeague } from '@/components/shared/pictures/league'
import { isSmall, live, percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export function WonRate({ won, league }: { won: Share; league?: Share | null }) {
  if (!live(won)) return null
  return (
    <span className="text-[length:calc(11px*var(--fs,1))] whitespace-nowrap tabular-nums">
      <span className="sr-only">won </span>
      <span className={cn('font-label text-caption font-bold', !isSmall(won) && 'text-positive')}>
        {percentText(won)}
      </span>
      {live(league) && !isSmall(league) && (
        <span className="ml-1.5 [&_svg]:size-2.5">
          {withLeague(`league ${percentText(league)}`)}
        </span>
      )}
    </span>
  )
}
