import type { VetoMap } from '@/api/generated'
import { Legend } from '@/components/shared/legend'
import { MapImage } from '@/components/shared/map-image'
import { Stack } from '@/components/shared/stack'
import { fraction, isSmall, percentText, xOfN } from '@/lib/stats/shapes'
import type { Share } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'

const FILL = {
  ban: 'bg-chart-1 text-primary-foreground',
  pick: 'bg-chart-2 text-background in-data-[theme=light]:bg-chart-4 in-data-[theme=light]:text-foreground',
  decider: 'bg-chart-5 text-background',
}

const KEYS = [
  { name: 'Banned first', look: 'bg-chart-1' },
  { name: 'Banned later', look: 'bg-[color-mix(in_oklab,var(--chart-1)_64%,black)]' },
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

const line = (name: string, s: Share) =>
  `${name} ${xOfN(s, 'series')}${isSmall(s) ? '' : ` (${percentText(s)})`}`

const textOf = (s: Share) => (isSmall(s) ? fraction(s) : percentText(s))

export const MapRates = ({ maps }: { maps: VetoMap[] }) => (
  <>
    <Legend items={KEYS} few={maps.some((m) => isSmall(m.bans)) && 'series'} />
    <ul className="grid gap-2">
      {mostOften(maps).map((m) => (
        <MapRow key={m.map} m={m} />
      ))}
    </ul>
  </>
)

function MapRow({ m }: { m: VetoMap }) {
  const { bans, first_bans: first, picks, decider } = m
  const parts = [
    {
      key: 'ban',
      count: bans.count,
      fill: FILL.ban,
      text: textOf(bans),
      bright: bans.count > 0 ? (100 * first.count) / bans.count : undefined,
    },
    { key: 'pick', count: picks.count, fill: FILL.pick, text: textOf(picks) },
    { key: 'decider', count: decider.count, fill: FILL.decider, text: textOf(decider) },
  ]
  const counts = [
    line('Banned', bans),
    line('Banned first', first),
    line('Banned later', { count: bans.count - first.count, total: bans.total }),
    line('Picked', picks),
    line('Decider', decider),
  ]
  return (
    <li
      id={m.map}
      tabIndex={0}
      data-tip={tip(mapTitle(m.map), ...counts)}
      className="relative row-live grid grid-cols-[calc(5rem+6rem*var(--fs,1))_minmax(0,1fr)] items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring max-sm:grid-cols-[minmax(0,1fr)] max-sm:gap-y-1"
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
