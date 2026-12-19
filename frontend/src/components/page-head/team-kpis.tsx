import type { ReactNode } from 'react'
import { useOperator, useOverview, WindowKind } from '@/api/generated'
import type { Rate } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { RateText } from '@/components/shared/rate'
import { ok } from '@/lib/query/api'
import { live } from '@/lib/stats/rate'
import { publishedTotals } from '@/lib/stats/totals'

type HeadKpi = { label: string; rate: Rate; note?: ReactNode; small?: boolean }

function useHeadKpis(team: string, series: Rate): HeadKpi[] {
  const ov = ok(useOverview(team, { window: WindowKind.all }).data)
  const o = ok(useOperator(team, { window: WindowKind.all }).data)
  if (!ov?.scope) return [{ label: 'Series won', rate: series }]
  const { maps, rounds } = publishedTotals(ov.maps, ov.scope.played)
  return [
    ...(ov.record ? [{ label: 'Series won', rate: ov.record }] : []),
    { label: `Maps won${maps.suffix}`, rate: maps.rate, note: maps.note },
    {
      label: `Rounds won${rounds.suffix}`,
      rate: rounds.rate,
      note: rounds.note === maps.note ? undefined : rounds.note,
      small: true,
    },
    ...(o ? [{ label: 'With Operator', rate: o.won_with, small: true }] : []),
  ]
}

const value = (rate: Rate) =>
  live(rate) ? (
    <>
      {rate.x}
      <span className="text-base font-medium text-faint">/{rate.n}</span>
    </>
  ) : (
    <RateText rate={rate} className="font-medium" />
  )

type TeamKpisProps = { team: string; series: Rate; still?: boolean }

export function TeamKpis({ team, series, still }: TeamKpisProps) {
  const shown = useHeadKpis(team, series)
  if (shown.length === 0) return null
  return (
    <dl
      className={`${still ? '' : 'head-sub '}grid gap-y-3 rounded-md bg-raised py-3.5 shadow-(--shadow-float) [--hd:640ms] sm:flex ${shown.length > 1 ? 'grid-cols-2' : ''}`}
    >
      {shown.map((k) => (
        <div
          key={k.label}
          className="flex flex-col-reverse border-l border-border px-3 first:border-0 max-sm:odd:border-0 md:px-[22px]"
        >
          <dt className="mt-1.5 font-label text-[11px] font-medium text-faint">{k.label}</dt>
          <dd
            className={`font-label leading-none font-bold tracking-[-0.02em] ${k.small ? 'text-[24px]' : 'text-[34px]'}`}
          >
            {k.note ? <Hint tip={k.note}>{value(k.rate)}</Hint> : value(k.rate)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
