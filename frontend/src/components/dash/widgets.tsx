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
import { ShareBar } from '@/components/shared/bars'
import { GoLink } from '@/components/shared/go'
import { GunArt } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Mirror, Plot } from '@/components/shared/plots'
import { Stat, Stats } from '@/components/shared/stat'
import { useLinks } from '@/hooks/use-links'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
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
    { mark: 'crosshair' as const, label: 'Pistols won', share: o.pistol.pistol, go: economy },
    {
      mark: 'credits' as const,
      label: 'After a won pistol',
      share: o.pistol.conversion,
      go: economy,
    },
    {
      mark: 'shield' as const,
      label: 'Full buys won',
      share: o.economy.find((e) => e.buy === 'full')?.won ?? NONE,
      go: economy,
    },
    ...(held && live(held.won_with)
      ? [
          {
            mark: 'scope' as const,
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

const useFive = ({ team, window, map }: TeamProps) =>
  fought(ok(usePlayers(team, { window, map }).data)?.players ?? [])
    .toSorted((a, b) => detailMaps(b) - detailMaps(a))
    .slice(0, 5)

const FIGHTS = [
  { name: 'Kills', look: 'bg-positive' },
  { name: 'Deaths', look: 'bg-negative' },
  { name: 'Assists', look: 'bg-side-2' },
]

/** The five with the most maps, each on their agent: kills, deaths and assists in an average map. */
export function Players(props: TeamProps) {
  const links = useLinks()
  const players = useFive(props)
  if (players.length === 0) return null
  return (
    <Block
      mark="skull"
      title="Fights in an average map"
      lead="Pick a player to see how they play."
      sub="Averages over their maps with round detail."
    >
      <Plot
        label="Kills, deaths and assists in an average map"
        bars={FIGHTS}
        items={players.map((p) => {
          const maps = detailMaps(p)
          const each = perMap(p.fights, maps).map(Number)
          const agent = p.agents[0]?.agent
          return {
            key: p.name,
            values: each,
            go: links.player(p.name),
            tip: tip(
              p.name,
              FIGHTS.map(({ name }, i) => `${name} ${each[i]}`).join(', '),
              `${unitCount(maps)} with round detail`,
            ),
            under: (
              <>
                {agent && <AgentIcon name={agent} size={40} className="rounded-full" />}
                <span className="flex max-w-full items-center gap-1.5 font-semibold">
                  <PlayerFlag handle={p.name} className="@max-md:hidden" />
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="xn">{unitCount(maps)}</span>
              </>
            ),
          }
        })}
      />
    </Block>
  )
}

/** Who opens the round: first deaths to the left, first kills to the right. */
export function Openings(props: TeamProps) {
  const links = useLinks()
  const players = useFive(props).toSorted(
    (a, b) => rankOf(b.fights.first_kills) - rankOf(a.fights.first_kills),
  )
  if (players.length === 0) return null
  return (
    <Block
      mark="crosshair"
      title="Who opens the round?"
      lead="How often each player makes the first kill, and how often they die first."
    >
      <Mirror
        label="First deaths and first kills"
        names={['First death', 'First kill']}
        unit="rounds"
        rows={players.map((p) => ({
          key: p.name,
          label: p.name,
          icon: p.agents[0] && (
            <AgentIcon name={p.agents[0].agent} size={32} className="rounded-full" />
          ),
          left: p.fights.first_deaths,
          right: p.fights.first_kills,
          go: links.player(p.name),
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
        <GunArt gun={top.weapon} className="mx-auto my-auto w-full max-w-60 py-3 [--turn:-6deg]" />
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

const VETO = [
  { name: 'Banned', look: 'bg-negative' },
  { name: 'Picked', look: 'bg-positive' },
  { name: 'Left over', look: 'bg-side-2' },
]
const VETO_MAPS = 8

/** What they do with each map in the veto, in series. */
export function MapVeto({ team, window }: TeamProps) {
  const links = useLinks()
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  const shown = maps
    .toSorted((a, b) => b.bans.count + b.picks.count - a.bans.count - a.picks.count)
    .slice(0, VETO_MAPS)
  return (
    <Block
      mark="ban"
      title="Which maps do they ban and pick?"
      lead="Pick a map to plan its veto."
      sub="Out of the series where the map was in the veto."
    >
      <Plot
        label="Bans and picks of each map"
        bars={VETO}
        note="Number of series"
        items={shown.map((m) => ({
          key: m.map,
          values: [m.bans, m.picks, m.decider].map((s) => s.count),
          go: links.map(m.map),
          tip: tip(
            mapTitle(m.map),
            `Banned: ${gamesLine(m.bans, 'series')}`,
            `Picked: ${gamesLine(m.picks, 'series')}`,
            `Left over: ${gamesLine(m.decider, 'series')}`,
          ),
          under: (
            <>
              <img
                src={mapImage(m.map, MapImageKind.list)}
                alt=""
                className="h-8 w-full max-w-14 rounded-sm object-cover"
              />
              <span className="max-w-full truncate text-label font-semibold">
                {mapTitle(m.map)}
              </span>
              <span className="xn">{m.bans.total} series</span>
            </>
          ),
        }))}
      />
    </Block>
  )
}
