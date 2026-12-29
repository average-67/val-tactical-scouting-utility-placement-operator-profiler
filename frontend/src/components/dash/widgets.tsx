import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  type MapRecord,
  type OverviewOut,
  type Share,
  useOperator,
  usePlayers,
  useVeto,
} from '@/api/generated'
import { detailMaps, fought, perMap } from '@/components/players/fights-data'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Block } from '@/components/shared/layout'
import { PairBars, ShareBar } from '@/components/shared/bars'
import { GoLink } from '@/components/shared/go'
import { Stat, Stats } from '@/components/shared/stat'
import { MapRates } from '@/components/veto/map-rates'
import { useLinks } from '@/hooks/use-links'
import { mapImage, MapImageKind, weaponImage } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { fraction, live, percentText, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

const NONE: Share = { count: 0, total: 0 }

type OverviewProps = {
  o: OverviewOut
  team: string
  window: string
  /** a map or a side is picked, which these numbers do not follow */
  cut?: boolean
}
const Aside = ({ children }: { children: ReactNode }) => (
  <span className="ml-auto text-label text-muted-foreground">{children}</span>
)
const WHOLE = 'All maps, both sides'

/** The rounds they win by what they bought, each a way into its page; how often they win at all stands in the page head. */
export function Rounds({ o, team, window, cut }: OverviewProps) {
  const held = ok(useOperator(team, { window }).data)
  const links = useLinks()
  const economy = teamTarget(team, 'economy')
  const tiles = [
    { label: 'Pistols won', share: o.pistol.pistol, go: economy },
    { label: 'After a won pistol', share: o.pistol.conversion, go: economy },
    {
      label: 'Full buys won',
      share: o.economy.find((e) => e.buy === 'full')?.won ?? NONE,
      go: economy,
    },
    ...(held && live(held.won_with)
      ? [
          {
            label: 'Won with the Operator',
            share: held.won_with,
            league: held.league_won_with,
            go: links.gun('operator'),
          },
        ]
      : []),
  ]
  return (
    <Block
      mark="credits"
      title="Which rounds do they win?"
      lead="Pick a number to open its page."
      aside={cut && <Aside>{WHOLE}</Aside>}
    >
      <Stats label="Rounds won">
        {tiles.map(({ label, go, ...t }) => (
          <Stat
            key={label}
            title={label}
            label={
              <GoLink go={go} whole className="no-underline">
                {label}
              </GoLink>
            }
            unit="rounds"
            {...t}
          />
        ))}
      </Stats>
    </Block>
  )
}

type TeamProps = { team: string; window: string; map?: string }

/** The five with the most maps: who opens the round, who dies first, and their average map. */
export function Openings({ team, window, map }: TeamProps) {
  const links = useLinks()
  const players = fought(ok(usePlayers(team, { window, map }).data)?.players ?? [])
    .toSorted((a, b) => detailMaps(b) - detailMaps(a))
    .slice(0, 5)
    .toSorted((a, b) => rankOf(b.fights.first_kills) - rankOf(a.fights.first_kills))
  if (players.length === 0) return null
  return (
    <Block
      mark="skull"
      title="Who opens the round?"
      lead="How often each player makes the first kill, and how often they die first."
      sub="Under the name: kills, deaths and assists in an average map."
    >
      <PairBars
        names={['First kill', 'First death']}
        items={players.map((p) => ({
          key: p.name,
          label: p.name,
          icon: p.agents[0] && <AgentIcon name={p.agents[0].agent} size={32} />,
          a: p.fights.first_kills,
          b: p.fights.first_deaths,
          note: `${perMap(p.fights, detailMaps(p)).join(' / ')} in ${unitCount(detailMaps(p))}`,
          link: links.player(p.name),
        }))}
      />
    </Block>
  )
}

/** The rifle they carry most. */
export function TopRifle({ team, window, map }: TeamProps) {
  const players = ok(usePlayers(team, { window, map }).data)?.players ?? []
  const rifles = players.map((p) => p.guns.filter((g) => g.kind === 'rifle'))
  const total = rifles.reduce((n, own) => n + Math.max(0, ...own.map((g) => g.rounds.total)), 0)
  const all = [...new Set(rifles.flat().map((g) => g.weapon))].map((weapon) => ({
    weapon,
    count: rifles.flat().reduce((n, g) => n + (g.weapon === weapon ? g.rounds.count : 0), 0),
  }))
  if (!total) return null
  const [top, next] = all.toSorted((a, b) => b.count - a.count)
  const share = { count: top.count, total }
  return (
    <Block mark="crosshair" title="Their rifle">
      <Link
        {...teamTarget(team, 'operator', { weapon: top.weapon })}
        className="group flex h-full flex-col no-underline! focus-visible:outline-2 focus-visible:outline-ring"
      >
        <img
          src={weaponImage(top.weapon)}
          alt=""
          className="mx-auto my-auto w-full max-w-60 -rotate-6 py-3 in-data-[theme=light]:brightness-35"
        />
        <p className="flex items-baseline justify-between gap-2">
          <span className="font-heading text-2xl leading-7 font-bold">
            {capitalise(top.weapon)}
          </span>
          <span className="font-label text-lg font-bold">{percentText(share)}</span>
        </p>
        <p className="text-caption text-muted-foreground">
          {fraction(share)} rifle rounds
          {next && `, then ${capitalise(next.weapon)} ${fraction({ count: next.count, total })}`}
        </p>
      </Link>
    </Block>
  )
}

const MAPS = 6

type MapsProps = { maps: MapRecord[]; team: string }

/** Their maps as pictures, most played first. */
export const Maps = ({ maps, team }: MapsProps) => (
  <Block mark="pin" title="Rounds won on each map">
    <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3">
      {maps.slice(0, MAPS).map((m) => (
        <li key={m.map}>
          <Link
            {...teamTarget(team, 'utility', { map: m.map })}
            data-tip={tip(
              mapTitle(m.map),
              gamesLine(m.rounds, 'rounds'),
              `Maps won: ${gamesLine(m.maps, 'maps')}`,
            )}
            className="press relative isolate grid h-[118px] no-underline! content-end overflow-hidden rounded-lg p-3 text-white focus-visible:outline-2 focus-visible:outline-ring"
          >
            <img
              src={mapImage(m.map, MapImageKind.list)}
              alt=""
              className="absolute inset-0 -z-10 size-full object-cover"
            />
            <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 to-black/15" />
            <span className="font-semibold">{mapTitle(m.map)}</span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-label text-xl leading-6 font-bold">
                {percentText(m.rounds)}
              </span>
              <span className="text-caption text-white/80">{fraction(m.rounds)}</span>
            </span>
            <ShareBar share={m.rounds} sm className="mt-1.5 bg-white/25" />
          </Link>
        </li>
      ))}
    </ul>
  </Block>
)

/** What they do with each map in the veto. */
export function MapVeto({ team, window }: TeamProps) {
  const links = useLinks()
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Which maps do they ban and pick?"
      lead="Pick a map to plan its veto."
      sub="Out of the series where the map was in the veto."
    >
      <MapRates maps={maps} linkOf={links.map} />
    </Block>
  )
}
