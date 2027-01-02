import type { Share as ShareValue } from '@/api/generated'
import { withLeague } from '@/components/shared/pictures/league'
import { tipOn } from '@/lib/app/tips/tips'
import { fraction, isSmall, percentText, solid } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { Stack } from './stack'

type WholePart = {
  key: string
  name: string
  share: ShareValue
  league?: ShareValue | null
  fill: string
  hint?: string
}

type PartsBarProps = { label: string; unit: string; parts: WholePart[] }

export function PartsBar({ label, unit, parts }: PartsBarProps) {
  const whole = parts[0]!.share
  const few = isSmall(whole)
  return (
    <section aria-label={label} className="grid content-start gap-3">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{label}</span>
        <span className="xn">{unitCount(whole.total, unit)}</span>
      </p>
      <Stack
        total={whole.total}
        few={few}
        parts={parts.map(({ key, share, fill }) => ({ key, count: share.count, fill }))}
      />
      <ul aria-label={label} className="grid grid-cols-3 gap-x-3">
        {parts.map(({ key, name, share, league, fill, hint }) => (
          <li
            key={key}
            {...tipOn(shareCard(name, share, { unit, league, hint }))}
            tabIndex={0}
            className="grid content-start gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="text-label text-muted-foreground">
              <span
                aria-hidden
                data-bar=""
                className={cn('mr-1.5 inline-block size-mark rounded-xs', fill)}
              />
              {name}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn(
                  'font-label font-bold tabular-nums',
                  few ? 'text-kpi-sm text-muted-foreground' : 'text-kpi',
                )}
              >
                {percentText(share)}
              </span>
              <span className={cn('xn', share.total && 'count')}>
                {share.total ? fraction(share) : `no ${unit}`}
              </span>
              {solid(league) && (
                <span className="xn">{withLeague(`league ${percentText(league)}`)}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
