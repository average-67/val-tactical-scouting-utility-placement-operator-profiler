import { ArrowRight } from 'lucide-react'
import type { VetoFollow } from '@/api/generated'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { mapTitle } from '@/lib/text/format'
import { isSmall, live } from '@/lib/stats/shapes'
import { shareTip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

export function AfterRows({ rows }: { rows: VetoFollow[] }) {
  return (
    <ul className="mt-3 space-y-1.5">
      {rows.map((a) => (
        <li
          key={`${a.gone}${a.then}`}
          data-tip={shareTip(
            `${mapTitle(a.then)} after ${mapTitle(a.gone)} is gone`,
            a.rate,
            undefined,
            'series',
          )}
          className="row-live grid grid-cols-[minmax(0,9rem)_1rem_minmax(0,9rem)_1fr_auto] items-center gap-3 @max-md:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapImage map={a.gone} width={44} height={22} />
            <span className="truncate">{mapTitle(a.gone)}</span>
          </span>
          <ArrowRight aria-label="then picks" className="size-4 text-faint" />
          <span className="flex min-w-0 items-center gap-2">
            <MapImage map={a.then} width={44} height={22} />
            <span className="truncate">{mapTitle(a.then)}</span>
          </span>
          <span className="relative h-2 rounded-full bg-track @max-md:col-span-2">
            {live(a.rate) && (
              <span
                className={cn(
                  'bar-fill absolute inset-y-0 left-0 block bg-bar',
                  isSmall(a.rate) && 'opacity-50',
                )}
                style={{ width: `${(100 * a.rate.count) / a.rate.total}%` }}
              />
            )}
          </span>
          <Share share={a.rate} unit="series" percent className="text-right @max-md:col-span-1" />
        </li>
      ))}
    </ul>
  )
}
