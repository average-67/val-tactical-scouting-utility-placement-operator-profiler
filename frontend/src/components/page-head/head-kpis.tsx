import type { Share } from '@/api/generated'
import { Skeleton } from '@/components/ui/skeleton'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { shareTip } from '@/lib/stats/tip'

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
          data-tip={shareTip(k.label, k.share, k.league, k.unit)}
          className="flex flex-col-reverse justify-end border-l border-border px-3 first:border-0 max-sm:flex-1 md:px-5"
        >
          <dt className="mt-1.5 font-label text-label font-medium text-muted-foreground">
            {k.label}
          </dt>
          <dd className="flex items-baseline gap-2 font-label leading-none tabular-nums max-sm:flex-col max-sm:gap-1.5">
            {!isSmall(k.share) && (
              <span className="text-[length:calc(28px*var(--fs,1))] font-bold tracking-[-0.02em]">
                {percentOf(k.share)}%
              </span>
            )}
            <span
              className={
                isSmall(k.share)
                  ? 'text-[length:calc(22px*var(--fs,1))] font-bold'
                  : 'text-label font-medium text-faint'
              }
            >
              {k.share.count} of {k.share.total}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
