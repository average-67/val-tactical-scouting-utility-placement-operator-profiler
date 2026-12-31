import type { VetoMap } from '@/api/generated'
import { Note } from '@/components/shared/layout/block'
import { MapThumb } from '@/components/shared/pictures/map-image'
import { Plot } from '@/components/shared/charts/plot'
import { useArrival } from '@/hooks/screen/use-arrival'
import { useLinks } from '@/hooks/address/use-links'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { mapTitle } from '@/lib/text/format'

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

const vetoTips = ({ bans, first_bans: first, picks, decider }: VetoMap) => [
  shareCard('Banned', bans, {
    unit: 'series',
    rows: bans.count ? [shareRow('Banned first', first, { unit: 'series' })] : [],
  }),
  shareCard('Picked', picks, { unit: 'series' }),
  shareCard('Decider', decider, { unit: 'series' }),
]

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
            tip: { title: mapTitle(map) },
            barTips: vetoTips(m),
            picture: <MapThumb map={map} />,
            name: mapTitle(map),
          }
        })}
      />
    </>
  )
}
