import { Link } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import { usePlayers } from '@/api/generated'
import { Columns } from '@/components/shared/charts/columns'
import { TeamName } from '@/components/shared/layout/names'
import { Block, Seg } from '@/components/shared/layout/block'
import { Face, FormerNote, NO_DATA } from '@/components/shared/charts/pair-table'
import { Stack } from '@/components/shared/charts/stack'
import { TeamBadge } from '@/components/teams/team-badge'
import { useChoice } from '@/hooks/address/use-pick'
import { usePageSearch, useTab, useTeamList } from '@/hooks/data/use-teams'
import { kindLabel } from '@/hooks/data/utility-view'
import { carryOpponent } from '@/lib/nav/carry'
import { staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { scaleTo, type Scale } from '@/lib/stats/scale'
import { countText, GREY_UNDER } from '@/lib/stats/shapes'
import { ChartKind, type TipCard } from '@/lib/stats/tip'
import { sumCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import {
  aMap,
  amountText,
  KIND_FILL,
  playersUsage,
  type PlayerUsage,
  type Usage,
  Use,
  usageOf,
} from './usage-data'

const USES = [
  [Use.used, 'Used'],
  [Use.unused, 'Unused'],
] as const
const TITLE = { [Use.used]: 'Utility used', [Use.unused]: 'Unused utility' }
const PER_MAP = { [Use.used]: 'Used per map', [Use.unused]: 'Unused per map' }

const LINK =
  'tap rounded-sm hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring'

type UsageBlockProps = {
  team: string
  opponent?: string
  window?: string
  map?: string
  aside?: string
}

export function UsageBlock({ team, opponent, window, map, aside }: UsageBlockProps) {
  const [use, setUse] = useChoice('use', USES)
  const mine = usePlayers(team, { window, map })
  const theirs = usePlayers(opponent ?? team, { window, map })
  if (mine.isPending || theirs.isPending) return null
  const sides = [
    { slug: team, vs: opponent, out: ok(mine.data) },
    ...(opponent ? [{ slug: opponent, vs: team, out: ok(theirs.data) }] : []),
  ].flatMap(({ out, ...side }) =>
    out?.utility
      ? [
          {
            ...side,
            whole: usageOf(out.utility, use),
            players: playersUsage(out, use),
            games: out.games,
          },
        ]
      : [],
  )
  if (sides.length < (opponent ? 2 : 1)) return null
  const scale = scaleTo(
    Math.max(...sides.flatMap((s) => s.players.map((p) => aMap(p.total, p))), 0),
  )
  return (
    <Block
      mark="smoke"
      busy={mine.isPlaceholderData || theirs.isPlaceholderData}
      title={`${TITLE[use]}${map ? ` on ${mapTitle(map)}` : ''}`}
      lead={`Average per map, over ${sides.map((s) => mapsText(s.whole.maps, s.games)).join(' and ')}.`}
      sub="GRID gives skills only for the maps of the hackathon's events; the others have results alone. Press a kind or a player to open their page. Unused: a charge still in hand when a round ended, also of a player who died. One kept for the next round counts again there. Dashes and other movement are left out. Bars: the current players, at an earlier team when they have no round detail here."
      aside={aside}
      controls={<Seg label="Show" value={use} options={USES} onChange={setUse} />}
    >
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

const mapsText = (detail: number, all: number) =>
  detail === all ? unitCount(all) : `the ${detail} of ${unitCount(all)} with skill data`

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
  const seen = players.filter((p) => p.maps > 0)
  return (
    <section className="@container min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <TeamBadge slug={slug} tag={tag} className="size-10" />
        <div className="min-w-24 flex-1">
          <h3 className="text-section font-semibold break-words">
            <TeamName slug={slug} />
          </h3>
        </div>
        <p
          {...tipOn({ title: PER_MAP[use], count: unitCount(whole.maps) })}
          tabIndex={0}
          className="ml-auto shrink-0 rounded-sm text-right focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="block text-caption text-muted-foreground">{PER_MAP[use]}</span>
          <span className="font-label text-kpi-sm font-bold">
            {amountText(whole.total / whole.maps)}
          </span>
        </p>
      </div>
      <Kinds open={open} whole={whole} players={players} use={use} />
      {seen.length > 0 && <Bars open={open} players={seen} use={use} scale={scale} />}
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

function kindCard(kind: string, whole: Usage, players: PlayerUsage[], use: Use): TipCard {
  const per = (u: Usage) => aMap(u.parts.find((p) => p.kind === kind)?.count ?? 0, u)
  const most = Math.max(0, ...players.map(per))
  const count = whole.parts.find((p) => p.kind === kind)?.count ?? 0
  const bars = players
    .filter((p) => per(p) > 0)
    .sort((a, b) => per(b) - per(a))
    .map((p) => ({
      name: p.name,
      value: amountText(per(p)),
      part: (100 * per(p)) / most,
      look: KIND_FILL[kind],
      note: p.maps === whole.maps ? undefined : unitCount(p.maps),
      few: p.maps < GREY_UNDER,
    }))
  return {
    title: kindLabel(kind),
    sub: `${PER_MAP[use]}, by player`,
    unit: 'maps',
    value: amountText(count / whole.maps),
    count: `${countText(count)} in ${unitCount(whole.maps)}`,
    few: whole.maps < GREY_UNDER,
    ...(bars.length && { chart: { kind: ChartKind.bars, bars } }),
  }
}

function playerCard({ name, maps, total, parts }: PlayerUsage, use: Use): TipCard {
  const used = parts
    .filter((p) => p.count > 0)
    .map(({ kind, count }) => ({
      name: kindLabel(kind),
      value: amountText(count / maps),
      look: KIND_FILL[kind],
    }))
  return sumCard(
    name,
    used,
    { value: amountText(total / maps) },
    { sub: PER_MAP[use], unit: 'maps', count: unitCount(maps), few: maps < GREY_UNDER },
  )
}

type KindsProps = {
  open: ReturnType<typeof useOpen>
  whole: Usage
  players: PlayerUsage[]
  use: Use
}

function Kinds({ open, whole, players, use }: KindsProps) {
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
              {...tipOn(kindCard(kind, whole, players, use))}
              className={cn(LINK, 'block h-full min-h-11 px-1.5 py-1')}
            >
              <span
                className="block font-label text-kpi-sm font-bold"
                style={{ color: `color-mix(in oklab, var(--kind-${kind}) 75%, var(--foreground))` }}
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
  const { name: teamName } = useTeamList()
  return (
    <div className="mt-5">
      <Columns
        label="By player"
        scale={scale}
        steps={players.map((player) => {
          const { name, agent, at, maps, total, parts } = player
          return {
            key: name,
            few: maps < GREY_UNDER,
            link: open('player', name),
            tip: maps ? playerCard(player, use) : NO_DATA,
            parts: parts.map(({ kind, count }) => ({
              key: kind,
              value: aMap(count, player),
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
                  {maps ? amountText(total / maps) : <span className="sr-only">{NO_DATA}</span>}
                </span>
                <Face name={name} agent={agent} />
                <span className="max-w-full text-center text-label font-semibold wrap-anywhere in-aria-[current=page]:text-accent-text sm:truncate">
                  {name}
                </span>
                {at && <FormerNote>at {teamName(at)}</FormerNote>}
              </>
            ),
          }
        })}
      />
    </div>
  )
}
