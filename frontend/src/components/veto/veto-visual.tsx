import { ArrowRight } from 'lucide-react'
import type { VetoFollow, VetoMap } from '@/api/generated'
import { HeatCell } from '@/components/shared/heat-cell'
import { HistoryPopover } from '@/components/shared/history-popover'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { mapTitle } from '@/lib/text/format'
import { isSmall, live, percent, solid } from '@/lib/stats/shapes'
import { shareTip } from '@/lib/stats/tip'
import type { Share as ShareValue } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

const RATES: readonly (readonly [string, (m: VetoMap) => ShareValue])[] = [
  ['Banned', (m) => m.bans],
  ['Banned first', (m) => m.first_bans],
  ['Picked', (m) => m.picks],
  ['Decider', (m) => m.decider],
]

export function MapRates({ maps }: { maps: VetoMap[] }) {
  const top = Math.max(
    1,
    ...maps.flatMap((m) => RATES.map(([, f]) => (solid(f(m)) ? percent(f(m)) : 0))),
  )
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[460px] border-separate border-spacing-1 text-center">
        <caption className="sr-only">Bans and picks by map</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Map</span>
            </th>
            {RATES.map(([name]) => (
              <th key={name} scope="col" className="text-label font-normal text-muted-foreground">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {maps.map((m) => (
            <tr key={m.map}>
              <th scope="row" className="pr-3 text-left font-medium">
                <span className="flex items-center gap-3">
                  <MapImage map={m.map} width={88} height={40} />
                  <HistoryPopover
                    title={`Maps played on ${mapTitle(m.map)}`}
                    extra={{ map: m.map }}
                  >
                    {mapTitle(m.map)}
                  </HistoryPopover>
                </span>
              </th>
              {RATES.map(([name, f]) => (
                <HeatCell
                  key={name}
                  share={f(m)}
                  top={top}
                  tip={`${mapTitle(m.map)}, ${name.toLowerCase()}: ${f(m).count} of ${f(m).total} series`}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AfterRows({ rows }: { rows: VetoFollow[] }) {
  return (
    <ul className="mt-3 space-y-1.5">
      {rows.map((a) => (
        <li
          key={`${a.gone}${a.then}`}
          data-tip={shareTip(
            `${mapTitle(a.then)} after ${mapTitle(a.gone)} is gone`,
            a.rate,
            undefined,
            'series',
          )}
          className="row-live grid grid-cols-[minmax(0,9rem)_1rem_minmax(0,9rem)_1fr_auto] items-center gap-3 max-sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapImage map={a.gone} width={44} height={22} />
            <span className="truncate">{mapTitle(a.gone)}</span>
          </span>
          <ArrowRight aria-label="then picks" className="size-4 text-faint" />
          <span className="flex min-w-0 items-center gap-2">
            <MapImage map={a.then} width={44} height={22} />
            <span className="truncate">{mapTitle(a.then)}</span>
          </span>
          <span className="relative h-2 rounded-full bg-track max-sm:col-span-2">
            {live(a.rate) && (
              <span
                className={cn(
                  'bar-fill absolute inset-y-0 left-0 block bg-bar',
                  isSmall(a.rate) && 'opacity-50',
                )}
                style={{ width: `${(100 * a.rate.count) / a.rate.total}%` }}
              />
            )}
          </span>
          <Share share={a.rate} unit="series" percent className="text-right max-sm:col-span-1" />
        </li>
      ))}
    </ul>
  )
}
