import { Link } from '@tanstack/react-router'
import {
  type MapRecord,
  type OverviewOut,
  type Share,
  Side,
  useOperator,
  usePlayers,
  useVeto,
  type VetoMap,
} from '@/api/generated'
import { detailMaps, fought, perMap } from '@/components/players/fights-data'
import { AgentIcon } from '@/components/shared/agent-icon'
import { PlayerFlag } from '@/components/shared/player-flag'
import { mapImage, MapImageKind, weaponImage } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { live, percentText } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { mapTotals } from '@/lib/stats/totals'
import { capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { BAD, type Bar, Bars, COLUMN, GOOD, Legend, Panel, Ring, StatTile, UNDER } from './panel'

const NONE: Share = { count: 0, total: 0 }
const lost = (s: Share): Share => ({ count: s.total - s.count, total: s.total })

type OverviewProps = {
  o: OverviewOut
  team: string
  window: string
  /** a map or a side is picked, which these numbers do not follow */
  cut?: boolean
  className?: string
}
const WHOLE = 'All maps, both sides'

/** How often they win: maps in the ring, rounds by side and by buy in the tiles. */
export function Overview({ o, team, window, cut, className }: OverviewProps) {
  const held = ok(useOperator(team, { window }).data)
  const { maps } = mapTotals(o.maps)
  const on = (side: Side) => o.sides.find((s) => s.side === side)?.rounds ?? NONE
  const full = o.economy.find((e) => e.buy === 'full')?.won ?? NONE
  return (
    <Panel
      title="How often they win"
      aside={cut ? WHOLE : `${o.maps_played} maps`}
      className={className}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 max-sm:justify-center">
        <Ring share={maps} label="Maps won" unit="maps" />
        <dl className="grid min-w-0 flex-1 basis-60 grid-cols-2 gap-2">
          <StatTile label="Won" share={maps} unit="maps" tone={GOOD} />
          <StatTile label="Lost" share={lost(maps)} unit="maps" tone={BAD} />
          <StatTile
            label="Attack rounds"
            share={on(Side.attacker)}
            unit="rounds"
            tone="border-side-1 from-side-1/20"
          />
          <StatTile
            label="Defence rounds"
            share={on(Side.defender)}
            unit="rounds"
            tone="border-side-2 from-side-2/20"
          />
        </dl>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Pistols" share={o.pistol.pistol} unit="rounds" />
        <StatTile label="After a pistol" share={o.pistol.conversion} unit="rounds" />
        <StatTile label="Full buys" share={full} unit="rounds" />
        {held && live(held.won_with) && (
          <StatTile
            label="With Operator"
            share={held.won_with}
            league={held.league_won_with}
            unit="rounds"
          />
        )}
      </dl>
    </Panel>
  )
}

const FIGHTS: Bar[] = [
  ['Kills', 'bg-positive'],
  ['Deaths', 'bg-negative'],
  ['Assists', 'bg-side-2'],
]

type TeamProps = { team: string; window: string; map?: string; className?: string }

/** The five with the most maps, each on their agent: kills, deaths and assists an average map. */
export function Players({ team, window, map, className }: TeamProps) {
  const players = fought(ok(usePlayers(team, { window, map }).data)?.players ?? [])
    .toSorted((a, b) => detailMaps(b) - detailMaps(a))
    .slice(0, 5)
  if (players.length === 0) return null
  const most = Math.max(...players.flatMap((p) => perMap(p.fights, detailMaps(p)).map(Number)))
  return (
    <Panel title="Fights in an average map" className={className} aside={<Legend bars={FIGHTS} />}>
      <ul className="grid grid-cols-5 gap-1 sm:gap-2">
        {players.map((p) => {
          const maps = detailMaps(p)
          const each = perMap(p.fights, maps).map(Number)
          const agent = p.agents[0]?.agent
          return (
            <li key={p.name} className="min-w-0">
              <Link
                {...teamTarget(team, 'players', { player: p.name })}
                data-tip={tip(
                  p.name,
                  FIGHTS.map(([label], i) => `${label} ${each[i]}`).join(', '),
                  `${maps} maps with round detail`,
                )}
                className={COLUMN}
              >
                <Bars bars={FIGHTS} values={each} most={most} />
                <span className={UNDER}>
                  {agent && <AgentIcon name={agent} size={40} className="rounded-full" />}
                  <span className="flex max-w-full items-center gap-1.5 font-semibold">
                    <PlayerFlag handle={p.name} className="max-sm:hidden" />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="xn">{maps} maps</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/** The rifle they carry most. */
export function TopRifle({ team, window, map, className }: TeamProps) {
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
    <Panel
      title="Their rifle"
      className={cn(
        'isolate flex flex-col border-[#8a6a2e]/40 bg-linear-to-br from-card to-[#6b5320]/35',
        className,
      )}
    >
      <img
        src={weaponImage(top.weapon)}
        alt=""
        className="mx-auto my-auto w-full max-w-60 -rotate-6 py-3 drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)]"
      />
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-heading text-2xl leading-7 font-bold">{capitalise(top.weapon)}</span>
        <span className="font-label text-lg font-bold">{percentText(share)}</span>
      </p>
      <p className="text-caption text-muted-foreground">
        {share.count}/{share.total} rifle rounds
        {next && `, then ${capitalise(next.weapon)} ${next.count}/${total}`}
      </p>
    </Panel>
  )
}

const MAPS = 6

type MapsProps = { maps: MapRecord[]; team: string; className?: string }

/** Their maps as pictures, most played first. */
export const Maps = ({ maps, team, className }: MapsProps) => (
  <Panel title="Rounds won on each map" className={className}>
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
              <span className="text-caption text-white/80">
                {m.rounds.count}/{m.rounds.total}
              </span>
            </span>
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
              <span
                className="block h-full bg-brand"
                style={{ width: percentText(m.rounds).replace('–', '0%') }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </Panel>
)

const VETO: Bar[] = [
  ['Banned', 'bg-negative'],
  ['Picked', 'bg-positive'],
  ['Left over', 'bg-side-2'],
]
const VETO_MAPS = 8

/** What they do with each map in the veto, in series. */
export function MapVeto({ team, window, className }: TeamProps) {
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  const counts = (m: VetoMap) => [m.bans, m.picks, m.decider].map((s) => s.count)
  const most = Math.max(1, ...maps.flatMap(counts))
  const shown = maps
    .toSorted((a, b) => b.bans.count + b.picks.count - a.bans.count - a.picks.count)
    .slice(0, VETO_MAPS)
  return (
    <Panel
      title={`Map veto, ${maps[0].bans.total} series`}
      className={className}
      aside={<Legend bars={VETO} />}
    >
      <ul className="grid auto-cols-fr grid-flow-col gap-1 sm:gap-2">
        {shown.map((m, i) => (
          <li key={m.map} className={cn('min-w-0', i > 4 && 'max-sm:hidden')}>
            <Link
              {...teamTarget(team, 'veto')}
              data-tip={tip(
                mapTitle(m.map),
                `Banned: ${gamesLine(m.bans, 'series')}`,
                `Picked: ${gamesLine(m.picks, 'series')}`,
                `Left over: ${gamesLine(m.decider, 'series')}`,
              )}
              className={COLUMN}
            >
              <Bars bars={VETO} values={counts(m)} most={most} />
              <span className={UNDER}>
                <img
                  src={mapImage(m.map, MapImageKind.list)}
                  alt=""
                  className="h-8 w-full max-w-14 rounded-sm object-cover"
                />
                <span className="max-w-full truncate text-label font-semibold">
                  {mapTitle(m.map)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

const OPENING: Bar[] = [
  ['First death', 'bg-negative'],
  ['First kill', 'bg-positive'],
]
const part = (s: Share) => s.count / Math.max(1, s.total)

/** Who opens the round: first deaths to the left, first kills to the right, each bar the share of their rounds. */
export function Openings({ team, window, map, className }: TeamProps) {
  const players = fought(ok(usePlayers(team, { window, map }).data)?.players ?? [])
    .toSorted((a, b) => detailMaps(b) - detailMaps(a))
    .slice(0, 5)
    .toSorted((a, b) => part(b.fights.first_kills) - part(a.fights.first_kills))
  if (players.length === 0) return null
  const most = Math.max(
    ...players.flatMap(({ fights: f }) => [part(f.first_kills), part(f.first_deaths)]),
  )
  return (
    <Panel title="Who opens the round" aside={<Legend bars={OPENING} />} className={className}>
      <ul className="grid h-[calc(100%-36px)] content-between gap-2.5">
        {players.map(({ name, agents, fights: f }) => (
          <li key={name}>
            <Link
              {...teamTarget(team, 'players', { player: name })}
              data-tip={tip(
                name,
                `First kill: ${gamesLine(f.first_kills, 'rounds')}`,
                `First death: ${gamesLine(f.first_deaths, 'rounds')}`,
              )}
              className="grid grid-cols-[2rem_minmax(0,6rem)_1fr] items-center gap-2 rounded-md no-underline! hover:bg-foreground/6 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {agents[0] && <AgentIcon name={agents[0].agent} size={32} className="rounded-full" />}
              <span className="col-start-2 min-w-0">
                <span className="block truncate font-semibold">{name}</span>
                <span className="xn">{f.rounds} rounds</span>
              </span>
              <span className="grid grid-cols-2">
                {[f.first_deaths, f.first_kills].map((s, right) => (
                  <span
                    key={OPENING[right][0]}
                    className={cn(
                      'flex items-center gap-2 py-1.5',
                      right ? 'border-l border-foreground/40' : 'flex-row-reverse',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('h-2', OPENING[right][1])}
                      style={{ width: `${(65 * part(s)) / most}%` }}
                    />
                    <span className="font-label text-label font-bold tabular-nums">{s.count}</span>
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
