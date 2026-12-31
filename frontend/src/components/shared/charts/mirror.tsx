import { type ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { fraction, isSmall, pct, percentText } from '@/lib/stats/shapes'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import { GoLink } from '@/components/shared/layout/go'
import { Legend } from '@/components/shared/charts/legend'

type MirrorRow = {
  key: string
  label: string
  icon?: ReactNode
  note?: ReactNode
  left: ShareValue
  right: ShareValue
  go?: Go
}

type MirrorProps = {
  label: string
  names: [left: string, right: string]
  rows: MirrorRow[]
  unit: string
}

const sidesOf = ({ left, right }: MirrorRow) => [left, right]

const LONGEST = 55
const LOOKS = ['bg-chart-2', 'bg-chart-1']

export function Mirror({ label, names, rows, unit }: MirrorProps) {
  const most = Math.max(1, ...rows.flatMap((r) => [pct(r.left), pct(r.right)]))
  const few = rows.some((r) => isSmall(r.left) || isSmall(r.right))
  return (
    <div className="flex flex-col only:h-full">
      <Legend items={names.map((name, i) => ({ name, look: LOOKS[i]! }))} few={few && unit} />
      <ul aria-label={label} className="grid grow content-between gap-2">
        {rows.map((r) => (
          <li
            key={r.key}
            {...tipOn({
              title: r.label,
              parts: sidesOf(r).map((s, i) => shareRow(names[i]!, s, { unit, look: LOOKS[i] })),
            })}
            tabIndex={r.go ? undefined : 0}
            className={cn(
              'relative -mx-1.5 grid grid-cols-[minmax(0,8rem)_1fr] items-center gap-2 rounded-md px-1.5 focus-visible:outline-2 focus-visible:outline-ring',
              r.go && 'row-live',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {r.icon}
              <span className="min-w-0">
                <span className="font-semibold break-words">
                  <GoLink go={r.go} whole>
                    {r.label}
                  </GoLink>
                </span>
                {r.note && <span className="xn block">{r.note}</span>}
              </span>
            </span>
            <span className="grid grid-cols-2">
              {sidesOf(r).map((s, right) => (
                <span
                  key={right}
                  {...tipOn(shareCard(names[right]!, s, { unit }))}
                  className={cn(
                    'flex items-center gap-2 py-1.5',
                    right ? 'border-l border-foreground/40' : 'flex-row-reverse text-right',
                  )}
                >
                  <span
                    aria-hidden
                    data-bar=""
                    className={cn('bar-fill h-bar', LOOKS[right], isSmall(s) && 'opacity-few')}
                    style={{ width: `${(LONGEST * pct(s)) / most}%` }}
                  />
                  <span className="grid leading-4 tabular-nums">
                    <span
                      className={cn(
                        'font-label text-label font-bold',
                        isSmall(s) && 'text-muted-foreground',
                      )}
                    >
                      {percentText(s)}
                    </span>
                    <span className="count text-caption text-muted-foreground">{fraction(s)}</span>
                  </span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
