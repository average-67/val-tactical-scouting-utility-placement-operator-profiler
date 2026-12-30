import type { Share } from '@/api/generated'
import { ShareFigure } from '@/components/shared/stat'
import { Skeleton } from '@/components/ui/skeleton'
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'

export type HeadKpi = { label: string; share: Share; unit: string; league?: Share }

type HeadKpisProps = { items?: HeadKpi[]; pending?: boolean; stale?: boolean; still?: boolean }

/** The team's record in the window: the same strip in the head of every page about a team. */
export function HeadKpis({ items = [], pending, stale, still }: HeadKpisProps) {
  if (pending) return <Skeleton className="late-in h-[4.75rem] w-full rounded-md sm:w-96" />
  const shown = items.filter((k) => k.share.total > 0)
  if (shown.length === 0) return null
  return (
    <dl
      aria-label="Record in this window"
      aria-busy={stale}
      className={`${still ? '' : 'head-sub '}flex rounded-md bg-raised py-3 shadow-(--shadow-float) transition-opacity [--hd:320ms] max-sm:w-full ${stale ? 'opacity-50' : ''}`}
    >
      {shown.map((k) => (
        <div
          key={k.label}
          {...tipOn(shareCard(k.label, k.share, { unit: k.unit, league: k.league }))}
          tabIndex={0}
          className="flex flex-col-reverse justify-end rounded-sm border-l border-border px-3 first:border-0 focus-visible:outline-2 focus-visible:outline-ring max-sm:flex-1 md:px-5"
        >
          <dt className="mt-1.5 font-label text-label font-medium text-muted-foreground">
            {k.label}
          </dt>
          <dd>
            <ShareFigure share={k.share} className="max-sm:flex-col" />
          </dd>
        </div>
      ))}
    </dl>
  )
}
