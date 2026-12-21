import { keepPreviousData } from '@tanstack/react-query'
import { useOperator, useOverview } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import type { Share } from '@/api/generated'
import { Share as ShareText } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { live } from '@/lib/stats/shapes'
import { mapTotals } from '@/lib/stats/totals'

type HeadKpi = { label: string; share: Share; unit: string; small?: boolean }

function useHeadKpis(team: string, series: Share, window: string, map?: string): HeadKpi[] {
  const ov = ok(useOverview(team, { window }).data)
  const o = ok(
    useOperator(team, { window, map }, { query: { placeholderData: keepPreviousData } }).data,
  )
  if (!ov) return [{ label: 'Series won', share: series, unit: 'series' }]
  const { maps, rounds } = mapTotals(map ? ov.maps.filter((m) => m.map === map) : ov.maps)
  return [
    ...(ov.record ? [{ label: 'Series won', share: ov.record, unit: 'series' }] : []),
    { label: 'Maps won', share: maps, unit: 'maps' },
    { label: 'Rounds won', share: rounds, unit: 'rounds', small: true },
    ...(o ? [{ label: 'With Operator', share: o.won_with, unit: 'rounds', small: true }] : []),
  ]
}

const value = (share: Share, unit: string) =>
  live(share) ? (
    <>
      {share.count}
      <span className="text-base font-medium text-faint"> of {share.total}</span>
    </>
  ) : (
    <ShareText share={share} unit={unit} className="font-medium" />
  )

// The figures count the page's window (all games until the page's answer names it). With a map,
// maps, rounds and Operator rounds count on that map; series stay the team's.
type TeamKpisProps = { team: string; series: Share; still?: boolean; window?: string; map?: string }

export function TeamKpis({ team, series, still, window = WindowKind.all, map }: TeamKpisProps) {
  const shown = useHeadKpis(team, series, window, map)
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
            key={map}
            className={`${map ? 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300 ' : ''}font-label leading-none font-bold tracking-[-0.02em] ${k.small ? 'text-[24px]' : 'text-[34px]'}`}
          >
            {value(k.share, k.unit)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
