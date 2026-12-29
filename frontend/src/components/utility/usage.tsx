import { Link } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import { usePlayers } from '@/api/generated'
import { useCarriedSearch } from '@/components/app/sidebar-context'
import { Block } from '@/components/shared/layout'
import { Face } from '@/components/shared/pair-table'
import { Pills } from '@/components/shared/pills'
import { TeamBadge } from '@/components/teams/team-badge'
import { useChoice } from '@/hooks/use-pick'
import { usePageSearch, useTab, useTeamList } from '@/hooks/use-teams'
import { kindLabel, type UtilityClass } from '@/hooks/utility-view'
import { carry } from '@/lib/nav/carry'
import { staysInTab, teamTarget } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import {
  amountText,
  playersUsage,
  type PlayerUsage,
  scaleTo,
  type Usage,
  Use,
  usageOf,
} from './usage-data'

const USES = [
  [Use.used, 'Used'],
  [Use.unused, 'Unused'],
] as const
const TITLE = {
  [Use.used]: { one: 'How much utility do they use', two: 'Who uses more utility' },
  [Use.unused]: {
    one: 'How much utility do they leave unused',
    two: 'Who leaves more utility unused',
  },
}
const PER_MAP = { [Use.used]: 'Used per map', [Use.unused]: 'Unused per map' }

const PLOT = 'h-56 sm:h-64'
const LINK =
  'tap rounded-sm !no-underline hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring'

const colourOf = (kind: UtilityClass) => ({ background: `var(--kind-${kind})` })

type UsageBlockProps = { team: string; opponent?: string; window?: string; map?: string }

export function UsageBlock({ team, opponent, window, map }: UsageBlockProps) {
  const [use, setUse] = useChoice('use', USES)
  const mine = usePlayers(team, { window, map })
  const theirs = usePlayers(opponent ?? team, { window, map })
  if (mine.isPending || theirs.isPending) return null
  const sides = [
    { slug: team, vs: opponent, out: ok(mine.data) },
    ...(opponent ? [{ slug: opponent, vs: team, out: ok(theirs.data) }] : []),
  ].flatMap(({ out, ...side }) =>
    out?.utility
      ? [{ ...side, whole: usageOf(out.utility, use), players: playersUsage(out.players, use) }]
      : [],
  )
  if (sides.length < (opponent ? 2 : 1)) return null
  const scale = scaleTo(
    Math.max(...sides.flatMap((s) => s.players.map((p) => p.total / p.maps)), 0),
  )
  return (
    <Block
      mark="smoke"
      busy={mine.isPlaceholderData || theirs.isPlaceholderData}
      title={`${TITLE[use][opponent ? 'two' : 'one']}${map ? ` on ${mapTitle(map)}` : ''}?`}
      lead="Average per map, whole team, both sides, every agent and opponent. Press a kind or a player to open their page."
      sub="Unused: a charge still in hand when a round ended, also of a player who died. One kept for the next round counts again there. Dashes and other movement are left out. Bars: the five players with the most maps."
      aside={<Pills value={use} options={USES} onPick={setUse} />}
    >
      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)] gap-4',
          opponent &&
            'max-sm:divide-y max-sm:[&>*+*]:pt-4 sm:[&>*]:rounded-md sm:[&>*]:border sm:[&>*]:p-4 xl:grid-cols-2',
        )}
      >
        {sides.map((side) => (
          <TeamUsage key={side.slug} {...side} use={use} scale={scale} />
        ))}
      </div>
      {sides.some((s) => [s.whole, ...s.players].some((u) => u.maps < GREY_UNDER)) && (
        <p className="mt-2 text-caption text-faint">Faded: fewer than 8 maps.</p>
      )}
    </Block>
  )
}

type TeamUsageProps = {
  slug: string
  vs?: string
  whole: Usage
  players: PlayerUsage[]
  use: Use
  scale: ReturnType<typeof scaleTo>
}

function TeamUsage({ slug, vs, whole, players, use, scale }: TeamUsageProps) {
  const { options, name } = useTeamList()
  const open = useOpen(slug, vs)
  const tag = options.find((t) => t.slug === slug)?.tag ?? slug
  return (
    <section className="@container min-w-0">
      <div className="flex items-center gap-3">
        <TeamBadge slug={slug} tag={tag} className="size-10" />
        <div className="min-w-0 grow">
          <h3 className="truncate text-section font-semibold">{name(slug)}</h3>
          <p className="text-caption text-muted-foreground">{unitCount(whole.maps)}</p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-caption text-muted-foreground">{PER_MAP[use]}</span>
          <span className="font-label text-xl leading-6 font-bold">
            {amountText(whole.total / whole.maps)}
          </span>
        </p>
      </div>
      <Kinds open={open} whole={whole} use={use} />
      <Bars open={open} players={players} use={use} scale={scale} />
    </section>
  )
}

const PAGE_OF = { kind: 'utility', player: 'players' } as const
const OWN_PICKS: PageSearch = { agent: undefined, player: undefined, ability: undefined }

function useOpen(slug: string, vs?: string) {
  const here = useTab()
  const search = usePageSearch()
  const { map } = useCarriedSearch(slug, true)
  return (key: keyof typeof PAGE_OF, value: string) => {
    const page = PAGE_OF[key]
    const kept = here === page ? { ...search, ...OWN_PICKS } : { window: search.window, map }
    return {
      ...teamTarget(slug, page, { ...kept, [key]: value }),
      onClick: (e: MouseEvent) => {
        if (!staysInTab(e)) return
        if (vs) carry('vs', vs)
        if (here === page) scrollTo(0, 0)
      },
    }
  }
}

type KindsProps = { open: ReturnType<typeof useOpen>; whole: Usage; use: Use }

function Kinds({ open, whole, use }: KindsProps) {
  const { maps, total, parts } = whole
  return (
    <>
      <div aria-hidden className={cn('mt-4 flex h-4 gap-0.5', maps < GREY_UNDER && 'opacity-50')}>
        {parts.map(
          ({ kind, count }) =>
            count > 0 && (
              <span
                key={kind}
                className="bar-fill min-w-0.5 rounded-[2px]"
                style={{ ...colourOf(kind), width: `${(100 * count) / total}%` }}
              />
            ),
        )}
      </div>
      <ul
        aria-label="By kind"
        className="-mx-1.5 mt-2 grid grid-cols-2 gap-y-1 @min-[16em]:grid-cols-3 @min-[22em]:grid-cols-4 @min-[48em]:grid-cols-8"
      >
        {parts.map(({ kind, count }) => (
          <li key={kind}>
            <Link
              {...open('kind', kind)}
              data-tip={tip(
                kindLabel(kind),
                `${PER_MAP[use]}: ${amountText(count / maps)}`,
                `${count.toLocaleString('en')} in ${unitCount(maps)}`,
              )}
              className={cn(LINK, 'block h-full min-h-11 px-1.5 py-1')}
            >
              <span
                className="block font-label text-xl leading-6 font-bold"
                style={{ color: `var(--kind-${kind})` }}
              >
                {amountText(count / maps)}
              </span>
              <span className="block text-caption wrap-anywhere text-muted-foreground in-aria-[current=page]:text-accent-text">
                {kindLabel(kind)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

type BarsProps = Pick<KindsProps, 'open' | 'use'> & Pick<TeamUsageProps, 'players' | 'scale'>

function Bars({ open, players, use, scale }: BarsProps) {
  const up = (n: number) => `${(100 * n) / scale.top}%`
  return (
    <div className="relative mt-5 pt-2.5 pl-8">
      <div aria-hidden className={cn('absolute right-0 left-8', PLOT)}>
        {scale.ticks.map((v) => (
          <span key={v} className="absolute inset-x-0 border-t" style={{ bottom: up(v) }}>
            <span className="absolute right-full -translate-y-1/2 pr-2 text-label text-faint">
              {v}
            </span>
          </span>
        ))}
      </div>
      <ul aria-label="By player" className="flex">
        {players.map(({ name, agent, maps, total, parts }) => (
          <li key={name} className="min-w-0 flex-1">
            <Link
              {...open('player', name)}
              data-tip={tip(
                name,
                `${PER_MAP[use]}: ${amountText(total / maps)}, ${unitCount(maps)}`,
                ...parts.map(
                  ({ kind, count }) =>
                    count > 0 && `${kindLabel(kind)}: ${amountText(count / maps)}`,
                ),
              )}
              className={cn(LINK, 'flex flex-col items-center gap-2 pb-1.5')}
            >
              <span
                aria-hidden
                className={cn('relative flex w-full items-end justify-center', PLOT)}
              >
                <span className="absolute inset-y-0 border-l border-dotted border-line-strong" />
                <span
                  className="relative flex w-4 glide flex-col gap-0.5 bg-card"
                  style={{ height: up(total / maps) }}
                >
                  {parts.map(
                    ({ kind, count }) =>
                      count > 0 && (
                        <span
                          key={kind}
                          className={cn(
                            'min-h-0.5 glide rounded-[2px]',
                            maps < GREY_UNDER && 'opacity-50',
                          )}
                          style={{ ...colourOf(kind), height: `${(100 * count) / total}%` }}
                        />
                      ),
                  )}
                </span>
              </span>
              <span
                className={cn(
                  'mt-1 min-w-9 rounded-sm bg-foreground/8 px-1.5 py-1 text-center font-semibold',
                  maps < GREY_UNDER && 'text-muted-foreground',
                )}
              >
                {amountText(total / maps)}
              </span>
              <Face name={name} agent={agent} />
              <span className="max-w-full text-center text-label font-semibold wrap-anywhere in-aria-[current=page]:text-accent-text sm:truncate">
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
