import {
  type MapRecord,
  type OperatorOut,
  type OverviewOut,
  type Share,
  useOperator,
  usePlayers,
  useVeto,
} from '@/api/generated'
import { detailMaps, type Fought, fought, perMap } from '@/components/players/fights-data'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Block } from '@/components/shared/layout'
import { GoLink } from '@/components/shared/go'
import { GunArt } from '@/components/shared/icons'
import { PhotoTile } from '@/components/shared/photo-tile'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Mirror, Plot } from '@/components/shared/plots'
import { Stat, Stats } from '@/components/shared/stat'
import { MapRates } from '@/components/veto/map-rates'
import { useLinks } from '@/hooks/use-links'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { countText, live, rankOf } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { shareCard, shareRow, sumCard } from '@/lib/stats/tip-cards'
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
const WHOLE = 'All maps, both sides'

const nextCard = ({ conversion, bonus }: OverviewOut['pistol']) =>
  shareCard('After a won pistol', conversion, {
    unit: 'rounds',
    rows: live(bonus)
      ? [shareRow('Round 3, after winning 1 and 2', bonus, { unit: 'rounds' })]
      : [],
  })

const operatorCard = (held: OperatorOut) =>
  shareCard('Won with the Operator', held.won_with, {
    unit: 'rounds',
    league: held.league_won_with,
    rows: [
      shareRow('Without it', held.won_without, {
        unit: 'rounds',
        league: held.league_won_without,
      }),
    ],
  })

/** The rounds they win by what they bought, each a way into its page; how often they win at all stands in the page head. */
export function Rounds({ o, team, window, cut }: OverviewProps) {
  const held = ok(useOperator(team, { window }).data)
  const links = useLinks()
  const economy = teamTarget(team, 'economy', { window })
  const full = o.economy.find((e) => e.buy === 'full')?.won ?? NONE
  const tiles = [
    { mark: 'crosshair' as const, label: 'Pistol rounds won', share: o.pistol.pistol, go: economy },
    {
      mark: 'credits' as const,
      label: 'After a won pistol',
      share: o.pistol.conversion,
      go: economy,
      tip: nextCard(o.pistol),
    },
    {
      mark: 'shield' as const,
      label: 'Full buys won',
      share: full,
      go: economy,
      tip: shareCard('Full buys won', full, {
        unit: 'rounds',
        league: o.buy_style.find((b) => b.buy === 'full')?.league_won,
      }),
    },
    ...(held && live(held.won_with)
      ? [
          {
            mark: 'scope' as const,
            label: 'Won with the Operator',
            share: held.won_with,
            league: held.league_won_with,
            go: links.gun('operator'),
            tip: operatorCard(held),
          },
        ]
      : []),
  ]
  return (
    <Block
      mark="credits"
      title="Which rounds do they win?"
      few="rounds"
      lead="Press a number to open its page."
      aside={cut && WHOLE}
    >
      <Stats label="Rounds won">
        {tiles.map(({ label, go, ...t }) => (
          <Stat
            key={label}
            title={label}
            label={
              <GoLink go={go} whole>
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

export const FIGHTS = [
  { name: 'Kills', look: 'bg-chart-1' },
  { name: 'Deaths', look: 'bg-chart-2' },
  { name: 'Assists', look: 'bg-(--kind-flash)' },
]

const fightCard = (p: Fought): TipCard => ({
  title: p.name,
  rows: [
    shareRow('KAST', p.fights.kast, { unit: 'rounds' }),
    shareRow('Survived', p.fights.survived, { unit: 'rounds' }),
  ],
})

/** The five with the most maps, each on their agent: kills, deaths and assists in an average map. */
export function Players(props: TeamProps) {
  const links = useLinks()
  const players = useFive(props)
  if (players.length === 0) return null
  return (
    <Block
      mark="skull"
      title="Fights in an average map"
      lead="Press a player to see how they play."
      sub="Averages over their maps with round detail."
    >
      <Plot
        label="Kills, deaths and assists in an average map"
        bars={FIGHTS}
        items={players.map((p) => {
          const maps = detailMaps(p)
          const each = perMap(p.fights, maps)
          const agent = p.agents[0]?.agent
          return {
            key: p.name,
            values: each.map(Number),
            go: links.player(p.name),
            tip: fightCard(p),
            barTips: FIGHTS.map(({ name }, i) => ({
              title: `${name} a map`,
              value: each[i],
              count: unitCount(maps),
            })),
            picture: agent && <AgentIcon name={agent} size={40} className="rounded-full" />,
            name: (
              <>
                <PlayerFlag handle={p.name} />
                {p.name}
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

const rifleCard = (rifles: { weapon: string; count: number }[], total: number) =>
  sumCard(
    'Rounds with a rifle',
    rifles.map(({ weapon, count }) => ({ name: capitalise(weapon), value: countText(count) })),
    { value: countText(total) },
  )

/** The rifle they carry most. */
export function TopRifle({ team, window, map }: TeamProps) {
  const links = useLinks()
  const players = ok(usePlayers(team, { window, map }).data)?.players ?? []
  const rifles = players.map((p) => p.guns.filter((g) => g.kind === 'rifle'))
  const total = rifles.reduce((n, own) => n + Math.max(0, ...own.map((g) => g.rounds.total)), 0)
  const all = [...new Set(rifles.flat().map((g) => g.weapon))].map((weapon) => ({
    weapon,
    count: rifles.flat().reduce((n, g) => n + (g.weapon === weapon ? g.rounds.count : 0), 0),
  }))
  if (!total) return null
  const ranked = all.toSorted((a, b) => b.count - a.count)
  const [top, next] = ranked
  const share = { count: top.count, total }
  const gun = capitalise(top.weapon)
  return (
    <Block mark="crosshair" title="Their rifle" lead="Out of the rounds they had a rifle.">
      <PhotoTile
        plain
        go={links.gun(top.weapon, map)}
        tip={rifleCard(ranked, total)}
        art={
          <GunArt
            gun={top.weapon}
            className="absolute inset-x-0 top-0 bottom-20 -z-10 m-auto w-full max-w-60 p-3 [--turn:-6deg]"
          />
        }
        name={gun}
        note={next && `then ${capitalise(next.weapon)}`}
        share={share}
        unit="rounds"
        bar
        className="min-h-48"
      />
    </Block>
  )
}

const MAPS = 6

/** Their maps as pictures, most played first. */
export function Maps({ maps }: { maps: MapRecord[] }) {
  const links = useLinks()
  return (
    <Block mark="pin" title="Rounds won on each map" lead="Press a map to open it on Maps.">
      <ul className="grid h-full grid-cols-2 gap-2 @md:grid-cols-3">
        {maps.slice(0, MAPS).map((m) => (
          <li key={m.map}>
            <PhotoTile
              go={links.map(m.map)}
              tip={shareCard(mapTitle(m.map), m.rounds, {
                unit: 'rounds',
                sub: 'Rounds won',
                rows: [shareRow('Maps won', m.maps, { unit: 'maps' })],
              })}
              art={
                <img
                  src={mapImage(m.map, MapImageKind.list)}
                  alt=""
                  className="absolute inset-0 -z-10 size-full object-cover"
                />
              }
              name={mapTitle(m.map)}
              share={m.rounds}
              unit="rounds"
              bar
              className="min-h-30"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}

/** What they do with each map in the veto, in series. */
export function MapVeto({ team, window }: TeamProps) {
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Which maps do they ban and pick?"
      lead="Press a map to open it on Maps."
      sub="Out of the series where the map was in the veto. The dark part of a ban: not the first one."
    >
      <MapRates maps={maps} />
    </Block>
  )
}
