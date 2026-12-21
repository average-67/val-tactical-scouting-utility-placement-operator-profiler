import { keepPreviousData } from '@tanstack/react-query'
import { useOperator, useOverview } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import type { Share } from '@/api/generated'
import { Share as ShareText } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { live } from '@/lib/stats/shapes'
import { mapTotals } from '@/lib/stats/totals'

type HeadKpi = { label: string; share: Share; unit: string; small?: boolean }

// `stale`: a figure still shows the previous window while the new one loads
function useHeadKpis(
  team: string,
  series: Share,
  window: string,
  map?: string,
): { kpis: HeadKpi[]; stale: boolean } {
  const ovq = useOverview(team, { window })
  const oq = useOperator(team, { window, map }, { query: { placeholderData: keepPreviousData } })
  const ov = ok(ovq.data)
  const o = ok(oq.data)
  const stale = ovq.isPlaceholderData || oq.isPlaceholderData
  if (!ov) return { kpis: [{ label: 'Series won', share: series, unit: 'series' }], stale }
  const { maps, rounds } = mapTotals(map ? ov.maps.filter((m) => m.map === map) : ov.maps)
  const kpis = [
    ...(ov.record ? [{ label: 'Series won', share: ov.record, unit: 'series' }] : []),
    { label: 'Maps won', share: maps, unit: 'maps' },
    { label: 'Rounds won', share: rounds, unit: 'rounds', small: true },
    ...(o ? [{ label: 'With Operator', share: o.won_with, unit: 'rounds', small: true }] : []),
  ]
  return { kpis, stale }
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
  const { kpis: shown, stale } = useHeadKpis(team, series, window, map)
  if (shown.length === 0) return null
  return (
    <dl
      aria-busy={stale}
      className={`${still ? '' : 'head-sub '}grid gap-y-3 rounded-md bg-raised py-3.5 shadow-(--shadow-float) transition-opacity [--hd:640ms] sm:flex ${shown.length > 1 ? 'grid-cols-2' : ''} ${stale ? 'opacity-50' : ''}`}
    >
      {shown.map((k) => (
        <div
          key={k.label}
          className="flex flex-col-reverse border-l border-border px-3 first:border-0 max-sm:odd:border-0 md:px-[22px]"
        >
          <dt className="mt-1.5 font-label text-[length:calc(11px*var(--fs,1))] font-medium text-faint">
            {k.label}
          </dt>
          <dd
            key={map}
            className={`${map ? 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300 ' : ''}font-label leading-none font-bold tracking-[-0.02em] ${k.small ? 'text-[length:calc(24px*var(--fs,1))]' : 'text-[length:calc(34px*var(--fs,1))]'}`}
          >
            {value(k.share, k.unit)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
