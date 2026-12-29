import type { VetoMap } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { useTop } from '@/hooks/use-top'
import { isSmall, percentOf, xOfN } from '@/lib/stats/shapes'
import type { Share } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const FILL = {
  ban: 'bg-primary',
  pick: 'bg-chart-2 in-data-[theme=light]:bg-chart-4',
  decider: 'bg-chart-5',
}

const KEYS = [
  { label: 'Banned first', fill: FILL.ban },
  { label: 'Banned later', fill: FILL.ban, dark: true },
  { label: 'Picked', fill: FILL.pick },
  { label: 'Decider', fill: FILL.decider },
  { label: 'None of these', fill: 'bg-track' },
]

const partOf = ({ bans, picks, decider }: VetoMap) =>
  (bans.count + picks.count + decider.count) / bans.total

export const mostOften = (maps: VetoMap[]) =>
  maps
    .filter((m) => m.bans.total > 0)
    .toSorted((a, b) => partOf(b) - partOf(a) || b.bans.count - a.bans.count)

const line = (name: string, s: Share) =>
  `${name} ${xOfN(s, 'series')}${isSmall(s) ? '' : ` (${percentOf(s)}%)`}`

const POOL = 7

export function MapRates({ maps }: { maps: VetoMap[] }) {
  const shown = useTop(mostOften(maps), POOL)
  return (
    <>
      <ul className="grid gap-2">
        {shown.rows.map((m) => (
          <li
            key={m.map}
            id={m.map}
            className="grid grid-cols-[calc(5rem+6rem*var(--fs,1))_1fr] items-center gap-3 @max-md:grid-cols-1 @max-md:gap-y-1"
          >
            <span className="flex items-center gap-2 text-lg font-semibold">
              <MapImage map={m.map} width={72} height={36} />
              {mapTitle(m.map)}
            </span>
            <MapBar m={m} />
          </li>
        ))}
      </ul>
      {shown.toggle}
      <p className="mt-4 flex flex-wrap items-center gap-3 text-caption text-faint">
        {KEYS.map(({ label, fill, dark }) => (
          <span key={label}>
            <span aria-hidden className={cn('relative mr-1 inline-block size-2', fill)}>
              {dark && <span className="absolute inset-0 bg-black opacity-36" />}
            </span>
            {label}
          </span>
        ))}
      </p>
    </>
  )
}

function PartLabel({ share }: { share: Share }) {
  const text = isSmall(share) ? `${share.count}/${share.total}` : `${percentOf(share)}%`
  return (
    <span
      className={cn(
        'hidden px-1',
        text.length < 3 ? '@min-[1.625rem]:inline' : '@min-[2.25rem]:inline',
      )}
    >
      {text}
    </span>
  )
}

function MapBar({ m }: { m: VetoMap }) {
  const { bans, first_bans: first, picks, decider } = m
  const widthOf = (count: number) => (100 * count) / bans.total
  const onBright = 2 * first.count >= bans.count
  return (
    <Hint
      wide
      tip={
        <>
          <span className="block">{line('Banned', bans)}</span>
          <span className="block">{line('Banned first', first)}</span>
          <span className="block">
            {line('Banned later', { count: bans.count - first.count, total: bans.total })}
          </span>
          <span className="block">{line('Picked', picks)}</span>
          <span className="block">{line('Decider', decider)}</span>
        </>
      }
    >
      <span className="flex h-9">
        <span className="sr-only">{mapTitle(m.map)}</span>
        <span
          className={cn(
            'flex flex-1 bg-track text-label font-medium whitespace-nowrap transition-[margin] duration-(--dur) ease-(--ease) hover:-my-[3px]',
            isSmall(bans) && 'opacity-60',
          )}
        >
          {bans.count > 0 && (
            <span
              className={cn(
                'relative isolate @container flex items-center justify-center',
                FILL.ban,
                onBright ? 'text-primary-foreground' : 'text-white',
              )}
              style={{ width: `${widthOf(bans.count)}%` }}
            >
              <span
                aria-hidden
                className="absolute inset-y-0 right-0 -z-1 bg-black opacity-36"
                style={{ width: `${100 - (100 * first.count) / bans.count}%` }}
              />
              <PartLabel share={bans} />
            </span>
          )}
          {picks.count > 0 && (
            <span
              className={cn(
                '@container flex items-center justify-center text-background in-data-[theme=light]:text-foreground',
                FILL.pick,
              )}
              style={{ width: `${widthOf(picks.count)}%` }}
            >
              <PartLabel share={picks} />
            </span>
          )}
          {decider.count > 0 && (
            <span
              className={cn(
                '@container flex items-center justify-center text-background',
                FILL.decider,
              )}
              style={{ width: `${widthOf(decider.count)}%` }}
            >
              <PartLabel share={decider} />
            </span>
          )}
        </span>
      </span>
    </Hint>
  )
}
