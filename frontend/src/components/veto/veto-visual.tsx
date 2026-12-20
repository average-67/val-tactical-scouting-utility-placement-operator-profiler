import { ArrowRight } from 'lucide-react'
import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoStep } from '@/api/generated'
import { GamesPopover } from '@/components/shared/games-popover'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { useHistoryGames } from '@/hooks/use-history-games'
import { mapTitle } from '@/lib/text/format'
import { isSmall, live } from '@/lib/stats/shapes'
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
    <ol data-testid="veto-order" className="flex gap-2 overflow-x-auto pb-2">
      {steps.map((s) => {
        const ban = s.action === VetoAction.ban
        const body = (
          <>
            <span className="relative block">
              {s.map ? (
                <MapImage
                  map={s.map}
                  width={112}
                  height={56}
                  className={cn('block w-full', ban && 'opacity-45 grayscale')}
                />
              ) : (
                <span className="grid h-14 place-items-center rounded-sm bg-secondary text-label text-faint">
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
          <li key={s.step} className="w-28 shrink-0">
            {s.map ? (
              <button
                type="button"
                aria-label={`${s.step}. ${stepName(s)} ${mapTitle(s.map)}, show its rates`}
                onClick={() => goToMap(s.map as string)}
                className="w-full rounded-sm p-1 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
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

type RateBarProps = { label: string; share: ShareValue; games?: boolean; map: string }

function RateBar({ label, share, games, map }: RateBarProps) {
  const load = useHistoryGames({ map })
  const has = live(share)
  const count = <Share share={share} unit="series" compact />
  return (
    <div className="min-w-0">
      <span className="text-caption text-faint">{label}</span>
      <span className="relative my-1 block h-2 rounded-full bg-track">
        {has && (
          <span
            className={cn(
              'bar-fill absolute inset-y-0 left-0 block rounded-full bg-primary',
              isSmall(share) && 'opacity-50',
            )}
            style={{ width: `${(100 * share.count) / share.total}%` }}
          />
        )}
      </span>
      <span className="text-label">
        {games && has ? (
          <GamesPopover load={load} title={`Maps played on ${mapTitle(map)}`}>
            {count}
          </GamesPopover>
        ) : (
          count
        )}
      </span>
    </div>
  )
}

export function MapRates({ maps }: { maps: VetoMap[] }) {
  return (
    <ul className="space-y-2">
      {maps.map((m) => (
        <li
          key={m.map}
          id={mapAnchor(m.map)}
          tabIndex={-1}
          className="grid grid-cols-[7rem_repeat(4,minmax(0,1fr))] items-center gap-3 rounded-sm p-1 focus-visible:outline-2 focus-visible:outline-ring max-sm:grid-cols-2"
        >
          <span className="flex items-center gap-2 max-sm:col-span-2">
            <MapImage map={m.map} width={56} height={28} />
            {mapTitle(m.map)}
          </span>
          <RateBar label="Banned" share={m.bans} map={m.map} />
          <RateBar label="First ban" share={m.first_bans} map={m.map} />
          <RateBar label="Picked" share={m.picks} map={m.map} games />
          <RateBar label="Decider" share={m.decider} map={m.map} />
        </li>
      ))}
    </ul>
  )
}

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
                  'bar-fill absolute inset-y-0 left-0 block rounded-full bg-primary',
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
