import type { VetoMap } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { MapImage } from '@/components/shared/map-image'
import { Stack } from '@/components/shared/stack'
import { useTop } from '@/components/shared/use-top'
import { useArrival } from '@/hooks/use-arrival'
import { fraction, isSmall, percentText } from '@/lib/stats/shapes'
import type { Share } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const FILL = {
  first: 'bg-chart-1 text-primary-foreground',
  later:
    'bg-[color-mix(in_oklab,var(--chart-1)_64%,black)] text-foreground in-data-[theme=light]:bg-[color-mix(in_oklab,var(--chart-1)_45%,var(--card))]',
  pick: 'bg-chart-2 text-background in-data-[theme=light]:bg-chart-4 in-data-[theme=light]:text-foreground',
  decider: 'bg-chart-5 text-background',
}

const KEYS = [
  { name: 'Banned first', look: 'bg-chart-1' },
  {
    name: 'Banned later',
    look: 'bg-[color-mix(in_oklab,var(--chart-1)_64%,black)] in-data-[theme=light]:bg-[color-mix(in_oklab,var(--chart-1)_45%,var(--card))]',
  },
  { name: 'Picked', look: 'bg-chart-2 in-data-[theme=light]:bg-chart-4' },
  { name: 'Decider', look: 'bg-chart-5' },
  { name: 'None of these', look: 'bg-track' },
]

const partOf = ({ bans, picks, decider }: VetoMap) =>
  (bans.count + picks.count + decider.count) / bans.total

export const mostOften = (maps: VetoMap[]) =>
  maps
    .filter((m) => m.bans.total > 0)
    .toSorted((a, b) => partOf(b) - partOf(a) || b.bans.count - a.bans.count)

const line = (name: string, s: Share) => `${name}: ${gamesLine(s, 'series')}`

const textOf = (s: Share) => (isSmall(s) ? fraction(s) : percentText(s))

const POOL = 7

type MapRatesProps = { maps: VetoMap[]; chosen?: string }

export function MapRates({ maps, chosen }: MapRatesProps) {
  const rows = mostOften(maps)
  const missing = chosen && !rows.some((m) => m.map === chosen) ? chosen : undefined
  const at = useArrival<HTMLDivElement>(missing)
  // a chosen map is never behind the button
  const shown = useTop('map rates', rows, chosen ? rows.length : POOL)
  return (
    <>
      {missing && (
        <div ref={at}>
          <Note>{mapTitle(missing)} was in no veto of this window.</Note>
        </div>
      )}
      <Legend items={KEYS} few={maps.some((m) => isSmall(m.bans)) && 'series'} />
      <ul className="grid gap-1">
        {shown.rows.map((m) => (
          <MapRow key={m.map} m={m} chosen={m.map === chosen} />
        ))}
      </ul>
      {shown.toggle}
    </>
  )
}

type MapRowProps = { m: VetoMap; chosen: boolean }

function MapRow({ m, chosen }: MapRowProps) {
  const at = useArrival<HTMLLIElement>(chosen)
  const { bans, first_bans: first, picks, decider } = m
  const later = { count: bans.count - first.count, total: bans.total }
  const parts = [
    { key: 'first', count: first.count, fill: FILL.first, text: textOf(first) },
    { key: 'later', count: later.count, fill: FILL.later, text: textOf(later) },
    { key: 'pick', count: picks.count, fill: FILL.pick, text: textOf(picks) },
    { key: 'decider', count: decider.count, fill: FILL.decider, text: textOf(decider) },
  ]
  const counts = [
    line('Banned', bans),
    line('Banned first', first),
    line('Banned later', later),
    line('Picked', picks),
    line('Decider', decider),
  ]
  return (
    <li
      ref={at}
      aria-current={chosen || undefined}
      tabIndex={0}
      data-tip={tip(mapTitle(m.map), ...counts)}
      className={cn(
        '-mx-1.5 grid grid-cols-[calc(5rem+6rem*var(--fs,1))_minmax(0,1fr)] items-center gap-3 rounded-sm px-1.5 py-0.5 focus-visible:outline-2 focus-visible:outline-ring max-sm:grid-cols-[minmax(0,1fr)] max-sm:gap-y-1',
        chosen && 'chosen',
      )}
    >
      <span className="flex items-center gap-2 text-lg font-semibold">
        <MapImage map={m.map} width={72} height={36} />
        {mapTitle(m.map)}
      </span>
      <span className="sr-only">{counts.join(', ')}</span>
      <div aria-hidden>
        <Stack parts={parts} total={bans.total} few={isSmall(bans)} />
      </div>
    </li>
  )
}
