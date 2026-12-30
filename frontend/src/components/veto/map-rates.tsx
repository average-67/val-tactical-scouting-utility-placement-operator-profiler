import type { VetoMap } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { MapThumb } from '@/components/shared/map-image'
import { Plot } from '@/components/shared/plots'
import { useArrival } from '@/hooks/use-arrival'
import { useLinks } from '@/hooks/use-links'
import { isSmall } from '@/lib/stats/shapes'
import { shareRow } from '@/lib/stats/share-row'
import type { TipCard } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

const BARS = [
  { name: 'Banned', look: 'bg-chart-1' },
  { name: 'Picked', look: 'bg-chart-2' },
  { name: 'Decider', look: 'bg-(--kind-flash)' },
]

const partOf = ({ bans, picks, decider }: VetoMap) =>
  (bans.count + picks.count + decider.count) / bans.total

export const mostOften = (maps: VetoMap[]) =>
  maps
    .filter((m) => m.bans.total > 0)
    .toSorted((a, b) => partOf(b) - partOf(a) || b.bans.count - a.bans.count)

function vetoCard({ map, bans, first_bans: first, picks, decider }: VetoMap): TipCard {
  const of = (count: number) => ({ count, total: bans.total })
  return {
    title: mapTitle(map),
    sub: 'Series with it in the veto',
    count: unitCount(bans.total, 'series'),
    unit: 'series',
    few: isSmall(bans),
    rows: [
      shareRow('Banned first', first, 'series', 'bg-chart-1'),
      shareRow('Banned later', of(bans.count - first.count), 'series', 'bg-chart-1/45'),
      shareRow(
        'Banned or picked by the other team',
        of(bans.total - bans.count - picks.count - decider.count),
        'series',
        'bg-foreground/12',
      ),
    ],
  }
}

type MapRatesProps = { maps: VetoMap[]; chosen?: string }

export function MapRates({ maps, chosen }: MapRatesProps) {
  const links = useLinks()
  const rows = mostOften(maps)
  const missing = chosen && !rows.some((m) => m.map === chosen) ? chosen : undefined
  const at = useArrival<HTMLDivElement>(missing)
  return (
    <>
      {missing && (
        <div ref={at}>
          <Note>{mapTitle(missing)} was in no veto of this window.</Note>
        </div>
      )}
      <Plot
        label="Bans and picks of each map"
        bars={BARS}
        note="Number of series"
        chosen={missing ? undefined : chosen}
        items={rows.map((m) => {
          const { map, bans, first_bans: first, picks, decider } = m
          return {
            key: map,
            values: [bans, picks, decider].map((s) => s.count),
            onTop: [bans.count - first.count],
            go: links.map(map),
            tip: vetoCard(m),
            picture: <MapThumb map={map} />,
            name: mapTitle(map),
          }
        })}
      />
    </>
  )
}
