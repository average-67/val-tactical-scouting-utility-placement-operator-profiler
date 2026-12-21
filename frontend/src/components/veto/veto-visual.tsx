import { ArrowRight } from 'lucide-react'
import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoStep } from '@/api/generated'
import { HeatCell } from '@/components/shared/heat-cell'
import { GamesPopover } from '@/components/shared/games-popover'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { useHistoryGames } from '@/hooks/use-history-games'
import { mapTitle } from '@/lib/text/format'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import type { Share as ShareValue } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export const mapAnchor = (map: string) => `veto-map-${map}`

// Scroll to the map's rates row and move focus there, if the page has one.
export function goToMap(map: string) {
  const el = document.getElementById(mapAnchor(map))
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.focus({ preventScroll: true })
}

export const stepName = (s: VetoStep) =>
  s.action === VetoAction.decider ? 'Decider' : s.action === VetoAction.ban ? 'Ban' : 'Pick'

type PlanStripProps = { steps: VetoStep[]; whoName: (w: VetoWho) => string }

export function PlanStrip({ steps, whoName }: PlanStripProps) {
  return (
    <ol
      data-testid="veto-order"
      className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3 max-sm:flex max-sm:overflow-x-auto max-sm:pb-2"
    >
      {steps.map((s) => {
        const ban = s.action === VetoAction.ban
        const body = (
          <>
            <span className="relative block">
              {s.map ? (
                <MapImage
                  map={s.map}
                  width={260}
                  height={96}
                  className={cn('block !w-full', ban && 'opacity-45 grayscale')}
                />
              ) : (
                <span className="grid h-24 place-items-center rounded-sm bg-secondary text-label text-faint">
                  No clear map
                </span>
              )}
              <span
                className={cn(
                  'absolute left-1 top-1 rounded-sm px-1.5 text-caption',
                  ban ? 'bg-card text-muted-foreground' : 'bg-primary text-primary-foreground',
                )}
              >
                {s.step}. {stepName(s)}
              </span>
            </span>
            <span className="mt-1 block truncate text-label text-muted-foreground">
              {whoName(s.who)}
            </span>
            {s.map && (
              <span className={cn('block truncate font-medium', ban && 'text-muted-foreground')}>
                {mapTitle(s.map)}
              </span>
            )}
            {s.rate && (
              <Share share={s.rate} unit="series" compact className="block text-caption" />
            )}
          </>
        )
        return (
          <li key={s.step} className="max-sm:w-36 max-sm:shrink-0">
            {s.map ? (
              <button
                type="button"
                aria-label={`${s.step}. ${stepName(s)} ${mapTitle(s.map)}, show its rates`}
                onClick={() => goToMap(s.map as string)}
                className="w-full rounded-sm p-1 text-left hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
              >
                {body}
              </button>
            ) : (
              <div className="p-1">{body}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

const RATES: readonly (readonly [string, (m: VetoMap) => ShareValue])[] = [
  ['Banned', (m) => m.bans],
  ['Banned first', (m) => m.first_bans],
  ['Picked', (m) => m.picks],
  ['Decider', (m) => m.decider],
]

function MapName({ map }: { map: string }) {
  const load = useHistoryGames({ map })
  return (
    <GamesPopover load={load} title={`Maps played on ${mapTitle(map)}`}>
      {mapTitle(map)}
    </GamesPopover>
  )
}

// A map a row, a choice a column; the darker the cell, the more often it happened.
export function MapRates({ maps }: { maps: VetoMap[] }) {
  const top = Math.max(1, ...maps.flatMap((m) => RATES.map(([, f]) => pct(f(m)))))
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
            <tr
              key={m.map}
              id={mapAnchor(m.map)}
              tabIndex={-1}
              className="focus-visible:outline-2 focus-visible:outline-ring"
            >
              <th scope="row" className="pr-3 text-left font-medium">
                <span className="flex items-center gap-3">
                  <MapImage map={m.map} width={88} height={40} />
                  <MapName map={m.map} />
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

const pct = (s: ShareValue) => (live(s) ? percentOf(s) : 0)

export function AfterRows({ rows }: { rows: VetoFollow[] }) {
  return (
    <ul className="mt-3 space-y-1.5">
      {rows.map((a) => (
        <li
          key={`${a.gone}${a.then}`}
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
