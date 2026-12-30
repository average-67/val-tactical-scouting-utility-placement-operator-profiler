import type { VetoMap } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { MapThumb } from '@/components/shared/map-image'
import { Plot } from '@/components/shared/plots'
import { useArrival } from '@/hooks/use-arrival'
import { useLinks } from '@/hooks/use-links'
import type { Share } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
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

const line = (name: string, s: Share) => `${name}: ${gamesLine(s, 'series')}`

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
        items={rows.map(({ map, bans, first_bans: first, picks, decider }) => ({
          key: map,
          values: [bans, picks, decider].map((s) => s.count),
          onTop: [bans.count - first.count],
          go: links.map(map),
          tip: tip(
            mapTitle(map),
            line('Banned', bans),
            line('Banned first', first),
            line('Banned later', { count: bans.count - first.count, total: bans.total }),
            line('Picked', picks),
            line('Decider', decider),
          ),
          picture: <MapThumb map={map} />,
          name: mapTitle(map),
        }))}
      />
    </>
  )
}
