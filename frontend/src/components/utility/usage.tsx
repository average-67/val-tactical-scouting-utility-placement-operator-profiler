import { Link } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import { usePlayers } from '@/api/generated'
import { Columns } from '@/components/shared/columns'
import { TeamName } from '@/components/shared/names'
import { Block, Seg } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { Face } from '@/components/shared/pair-table'
import { Stack } from '@/components/shared/stack'
import { TeamBadge } from '@/components/teams/team-badge'
import { useChoice } from '@/hooks/use-pick'
import { usePageSearch, useTab, useTeamList } from '@/hooks/use-teams'
import { kindLabel } from '@/hooks/utility-view'
import { carryOpponent } from '@/lib/nav/carry'
import { staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { scaleTo, type Scale } from '@/lib/stats/scale'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { amountText, playersUsage, type PlayerUsage, type Usage, Use, usageOf } from './usage-data'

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

const LINK =
  'tap rounded-sm no-underline hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring'

const KIND_FILL: Record<string, string> = {
  smoke: 'bg-(--kind-smoke)',
  flash: 'bg-(--kind-flash)',
  stall: 'bg-(--kind-stall)',
  recon: 'bg-(--kind-recon)',
  placeable: 'bg-(--kind-placeable)',
  wall: 'bg-(--kind-wall)',
  ultimate: 'bg-(--kind-ultimate)',
  other: 'bg-(--kind-other)',
}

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
      controls={<Seg label="Show" value={use} options={USES} onChange={setUse} />}
    >
      {sides.some((s) => [s.whole, ...s.players].some((u) => u.maps < GREY_UNDER)) && (
        <Legend items={[]} few="maps" />
      )}
      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)] gap-4',
          opponent &&
            'max-sm:divide-y max-sm:[&>*+*]:pt-4 sm:[&>*]:rounded-md sm:[&>*]:border sm:[&>*]:p-4 xl:grid-cols-2',
        )}
      >
        {sides.map((side) => (
          <TeamUsage key={side.slug} {...side} map={map} use={use} scale={scale} />
        ))}
      </div>
    </Block>
  )
}

type TeamUsageProps = {
  slug: string
  vs?: string
  map?: string
  whole: Usage
  players: PlayerUsage[]
  use: Use
  scale: Scale
}

function TeamUsage({ slug, vs, map, whole, players, use, scale }: TeamUsageProps) {
  const { options } = useTeamList()
  const open = useOpen(slug, vs, map)
  const tag = options.find((t) => t.slug === slug)?.tag ?? slug
  return (
    <section className="@container min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <TeamBadge slug={slug} tag={tag} className="size-10" />
        <div className="min-w-24 flex-1">
          <h3 className="text-section font-semibold break-words">
            <TeamName slug={slug} />
          </h3>
          <p className="text-caption text-muted-foreground">{unitCount(whole.maps)}</p>
        </div>
        <p className="ml-auto shrink-0 text-right">
          <span className="block text-caption text-muted-foreground">{PER_MAP[use]}</span>
          <span className="font-label text-kpi-sm font-bold">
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

function useOpen(slug: string, vs?: string, map?: string) {
  const here = useTab()
  const search = usePageSearch()
  return (key: keyof typeof PAGE_OF, value: string) => {
    const page = PAGE_OF[key]
    const kept = here === page ? { ...search, ...OWN_PICKS } : { window: search.window, map }
    return {
      ...teamTarget(slug, page, { ...kept, [key]: value }),
      onClick: (e: MouseEvent) => {
        if (!staysInTab(e)) return
        if (vs) carryOpponent(vs)
        if (here === page) setTimeout(() => scrollTo(0, 0))
      },
    }
  }
}

type KindsProps = { open: ReturnType<typeof useOpen>; whole: Usage; use: Use }

function Kinds({ open, whole, use }: KindsProps) {
  const { maps, total, parts } = whole
  return (
    <>
      <div aria-hidden className="mt-4">
        <Stack
          parts={parts.map(({ kind, count }) => ({ key: kind, count, fill: KIND_FILL[kind] }))}
          total={total}
          few={maps < GREY_UNDER}
        />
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
                className="block font-label text-kpi-sm font-bold"
                style={{ color: `color-mix(in oklab, var(--kind-${kind}) 75%, var(--foreground))` }}
              >
                {amountText(count / maps)}
              </span>
              <span className="block text-caption wrap-anywhere text-muted-foreground underline underline-offset-3 in-aria-[current=page]:text-accent-text">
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
  return (
    <div className="mt-5">
      <Columns
        label="By player"
        scale={scale}
        steps={players.map(({ name, agent, maps, total, parts }) => ({
          key: name,
          few: maps < GREY_UNDER,
          link: open('player', name),
          tip: tip(
            name,
            `${PER_MAP[use]}: ${amountText(total / maps)}, ${unitCount(maps)}`,
            ...parts.map(
              ({ kind, count }) => count > 0 && `${kindLabel(kind)}: ${amountText(count / maps)}`,
            ),
          ),
          parts: parts.map(({ kind, count }) => ({
            key: kind,
            value: count / maps,
            fill: KIND_FILL[kind],
          })),
          foot: (
            <>
              <span
                className={cn(
                  'mt-1 grid h-7 min-w-9 place-items-center rounded-xs bg-foreground/8 px-1 font-semibold',
                  maps < GREY_UNDER && 'text-muted-foreground',
                )}
              >
                {amountText(total / maps)}
              </span>
              <Face name={name} agent={agent} />
              <span className="max-w-full text-center text-label font-semibold wrap-anywhere underline underline-offset-3 in-aria-[current=page]:text-accent-text sm:truncate">
                {name}
              </span>
            </>
          ),
        }))}
      />
    </div>
  )
}
