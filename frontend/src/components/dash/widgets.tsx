import {
  type MapRecord,
  type OperatorOut,
  type OverviewOut,
  type Player,
  type Share,
  useOperator,
  usePlayers,
  useVeto,
} from '@/api/generated'
import {
  bigRounds,
  isFought,
  perMap,
  totalsCard,
  type Fought,
} from '@/components/players/fights/fights-data'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Block } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { GunArt } from '@/components/shared/pictures/icons'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { Mirror } from '@/components/shared/charts/mirror'
import { Plot } from '@/components/shared/charts/plot'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { MapRates } from '@/components/veto/map-rates'
import { useLinks } from '@/hooks/address/use-links'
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
  cut?: boolean
}
const WHOLE = 'All maps'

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

export function Rounds({ o, team, window, cut }: OverviewProps) {
  const held = ok(useOperator(team, { window }).data)
  const links = useLinks()
  const economy = teamTarget(team, 'economy', { window })
  const full = o.economy.find((e) => e.buy === 'full')?.won ?? NONE
  const league = o.buy_style.find((b) => b.buy === 'full')?.league_won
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
      league,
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
            tip: operatorCard(held),
          },
        ]
      : []),
  ]
  return (
    <Block
      mark="credits"
      title="Rounds won"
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

const useSquad = ({ team, window, map }: TeamProps) => ok(usePlayers(team, { window, map }).data)

const useFive = (props: TeamProps) =>
  (useSquad(props)?.players ?? []).filter((p) => p.totals.maps > 0)

export const FIGHTS = [
  { name: 'Kills', look: 'bg-chart-1' },
  { name: 'Deaths', look: 'bg-chart-2' },
  { name: 'Assists', look: 'bg-(--kind-flash)' },
]

const fightCard = (p: Player): TipCard => {
  const card = totalsCard(p)
  return {
    ...card,
    rows: [
      ...(card.rows ?? []),
      shareRow('Survived', p.totals.survived, { unit: 'rounds' }),
      ...(p.fights ? [shareRow('KAST', p.fights.kast, { unit: 'rounds' })] : []),
    ],
  }
}

export function Players(props: TeamProps) {
  const links = useLinks()
  const players = useFive(props)
  if (players.length === 0) return null
  return (
    <Block
      mark="skull"
      title="Fights per map"
      lead="Press a player to see how they play."
      sub="Averages over every map they played."
    >
      <Plot
        label="Kills, deaths and assists in an average map"
        bars={FIGHTS}
        items={players.map((p) => {
          const { maps } = p.totals
          const each = perMap(p.totals, maps)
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
            picture: agent && <AgentIcon name={agent} player={p.name} size={40} />,
            name: p.name,
          }
        })}
      />
    </Block>
  )
}

const DUELS = {
  title: 'Opening duels',
  lead: 'How often each player makes the first kill, and how often they die first.',
  names: ['First death', 'First kill'],
  of: ({ fights }: Fought) => [fights.first_deaths, fights.first_kills],
} as const

const ROUNDS = {
  title: 'Kills and survival',
  lead: 'How often each player stays alive in a round, and how often they get two or more kills.',
  names: ['Survived', '2+ kills'],
  of: ({ totals }: Player) => [totals.survived, bigRounds(totals)],
} as const

export function Openings(props: TeamProps) {
  const links = useLinks()
  const five = useFive(props)
  if (five.length === 0) return null
  const all = five.every(isFought)
  const { title, lead, names } = all ? DUELS : ROUNDS
  const rows = five
    .map((p) => ({ p, shares: all && isFought(p) ? DUELS.of(p) : ROUNDS.of(p) }))
    .toSorted((a, b) => rankOf(b.shares[1]) - rankOf(a.shares[1]))
  return (
    <Block mark="crosshair" title={title} lead={lead}>
      <Mirror
        label={names.join(' and ')}
        names={[...names]}
        unit="rounds"
        rows={rows.map(({ p, shares: [left, right] }) => ({
          key: p.name,
          label: p.name,
          icon: p.agents[0] && <AgentIcon name={p.agents[0].agent} player={p.name} size={32} />,
          left: left!,
          right: right!,
          go: links.player(p.name),
        }))}
      />
    </Block>
  )
}

const RIFLES = ['vandal', 'phantom']

export function TopRifle(props: TeamProps) {
  const links = useLinks()
  const detail = !!useSquad(props)?.detail_five.length
  const kills = useFive(props).flatMap((p) => p.weapon_kills)
  const ranked = RIFLES.map((weapon) => ({
    weapon,
    count: kills.reduce((n, k) => n + (k.weapon === weapon ? k.kills.count : 0), 0),
  })).toSorted((a, b) => b.count - a.count)
  const total = ranked.reduce((n, r) => n + r.count, 0)
  if (!total) return null
  const [top, next] = ranked as [(typeof ranked)[0], (typeof ranked)[0]]
  const tip = sumCard(
    'Kills with a rifle',
    ranked.map(({ weapon, count }) => ({ name: capitalise(weapon), value: countText(count) })),
    { value: countText(total) },
  )
  return (
    <Block mark="crosshair" title="Top rifle" lead="Out of their kills with a Vandal or a Phantom.">
      <PhotoTile
        plain
        go={detail ? links.gun(top.weapon, props.map) : undefined}
        tip={tip}
        art={
          <GunArt
            gun={top.weapon}
            className="absolute inset-x-0 top-0 bottom-20 -z-10 m-auto w-full max-w-60 p-3 [--turn:-6deg]"
          />
        }
        name={capitalise(top.weapon)}
        note={next.count > 0 && `then ${capitalise(next.weapon)}`}
        share={{ count: top.count, total }}
        unit="kills"
        bar
        className="min-h-48"
      />
    </Block>
  )
}

const MAPS = 6

export function Maps({ maps }: { maps: MapRecord[] }) {
  const links = useLinks()
  return (
    <Block mark="pin" title="Rounds won by map" lead="Press a map to open it on Maps.">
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

export function MapVeto({ team, window }: TeamProps) {
  const maps = ok(useVeto(team, { window }).data)?.maps ?? []
  if (maps.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Map bans and picks"
      lead="Press a map to open it on Maps."
      sub="Out of the series where the map was in the veto. The dark part of a ban: not the first one."
    >
      <MapRates maps={maps} />
    </Block>
  )
}
