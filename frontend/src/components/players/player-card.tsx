import { PastLine } from './past-line'
import { MapArt } from '@/components/shared/pictures/map-image'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { type AgentRate, BuyKind, type Player, type Share as ShareValue } from '@/api/generated'
import { playerGuns } from '@/components/operator/guns/guns-data'
import { AgentArt, AgentIcon } from '@/components/shared/pictures/agent-icon'
import { GoPicture } from '@/components/shared/layout/go'
import { Accent, Hero, PictureTile } from '@/components/shared/cards/hero'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { Hint } from '@/components/shared/tips/hint'
import { Gun } from '@/components/shared/pictures/icons'
import { Block } from '@/components/shared/layout/block'
import { HEAD_FLAG, PlayerFlag } from '@/components/shared/pictures/player-flag'
import { ShareBar } from '@/components/shared/charts/bars'
import { Share } from '@/components/shared/charts/share'
import { TrendLine } from '@/components/shared/charts/trend'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { splash } from '@/lib/game/head-art'
import { portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import {
  adrByEvent,
  adrPoints,
  kdByEvent,
  kdPoints,
  LOWEST_ADR,
  LOWEST_KD,
  withLine,
  wonByEvent,
} from '@/lib/stats/player-form'
import { countText, numberOf, pct, percentText, shareText } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { trendCard } from '@/lib/stats/trend'
import { tipOn } from '@/lib/app/tips/tips'
import { capitalise, SIDE_LABEL } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import {
  bestWorst,
  isFought,
  gunsOf,
  kdText,
  perMap,
  KIND_WORD,
  perRound,
  snipersOf,
  specialPistols,
} from '@/components/players/fights/fights-data'
import type { Fought, Style } from '@/components/players/fights/fights-data'
import { Places, SideIcon, SidesLine } from './player-tables'

const MOST = 3
const BEFORE = 5

const agentCard = (a: AgentRate): TipCard => {
  const role = roleOf(a.agent)
  return shareCard(capitalise(a.agent), a.games, {
    unit: 'maps',
    sub: role ? `${ROLE_NAME[role]}, picked` : 'Picked',
    rows: [shareRow('Won', a.won, { unit: 'maps' })],
  })
}

const kdCard = ({ totals }: Player): TipCard => ({
  title: 'K/D',
  sub: 'Kills for each death',
  value: kdText(totals),
  count: unitCount(totals.maps, 'maps'),
  rows: [
    { name: 'Kills', value: countText(totals.kills) },
    { name: 'Deaths', value: countText(totals.deaths) },
  ],
})

const adrCard = (p: Fought): TipCard => ({
  title: 'ADR',
  sub: 'Average damage to the other team a round',
  value: String(perRound(p.fights)),
  count: unitCount(p.fights.rounds, 'rounds'),
  rows: p.sides.map((s) => ({
    name: SIDE_LABEL[s.side],
    icon: <SideIcon side={s.side} />,
    value: String(perRound(s.fights)),
    note: unitCount(s.fights.rounds, 'rounds'),
  })),
})

const adrStat = (p: Fought) => {
  const points = adrPoints(adrByEvent(p.events ?? []))
  return {
    label: 'ADR',
    value: perRound(p.fights),
    sample: unitCount(p.fights.rounds, 'rounds'),
    trend: <TrendLine values={points.map((e) => e.value)} floor={LOWEST_ADR} />,
    tip: withLine(adrCard(p), points),
  }
}

const killsStat = ({ totals }: Player) => ({
  label: 'Kills a map',
  value: perMap(totals, totals.maps)[0],
  sample: unitCount(totals.maps, 'maps'),
})

type PlayerHeroProps = { p: Player; styles: Style[]; map?: string }

export function PlayerHero({ p, styles, map }: PlayerHeroProps) {
  const events = p.events ?? []
  const { row } = useAccuracyRows()
  const links = useLinks()
  const main = p.agents[0]
  const role = main && roleOf(main.agent)
  const kd = kdPoints(kdByEvent(events))
  const results = wonByEvent(events)
  const won = {
    count: events.reduce((n, e) => n + e.won.count, 0),
    total: p.totals.maps,
  }
  const shown = styles.find((s) => s.share)
  const where = map ?? bestWorst(p.maps).best?.map
  return (
    <Hero
      mark="crosshair"
      title={role ? ROLE_NAME[role] : 'No main role'}
      lead="On the agent they play most."
      name={
        <span className="flex items-center gap-x-3">
          <PlayerFlag handle={p.name} className={HEAD_FLAG} />
          <span className="min-w-0">{p.name}</span>
        </span>
      }
      note={
        main && (
          <span className="mt-1 inline-flex items-center gap-2 align-middle">
            Signature agents
            {p.agents.slice(0, MOST).map((a) => (
              <span key={a.agent} className="flex" {...tipOn(agentCard(a))}>
                <GoPicture
                  go={links.agent(a.agent, map)}
                  label={capitalise(a.agent)}
                  className="lift rounded-sm shadow-none! ring-1 ring-brand/70 hover:shadow-(--shadow-2)!"
                >
                  <AgentIcon name={a.agent} size={32} />
                </GoPicture>
              </span>
            ))}
          </span>
        )
      }
      test={
        map && <HoldsUp row={row('agent_pool_last20_on_map')} unit="picks" label="First agent" />
      }
      ground={where && splash(where)}
      figure={main && portrait(main.agent)}
      stats={[
        {
          label: 'K/D',
          value: kdText(p.totals),
          sample: unitCount(p.totals.maps, 'maps'),
          trend: <TrendLine values={kd.map((e) => e.value)} floor={LOWEST_KD} />,
          tip: withLine(kdCard(p), kd),
        },
        ...(events.length > 0
          ? [
              {
                label: 'Won',
                ...numberOf(won, 'maps'),
                trend: <TrendLine values={results.map((e) => pct(e.share))} />,
                ...(results.length > 0 && { tip: trendCard('Won', won, 'maps', results) }),
              },
            ]
          : []),
        isFought(p) ? adrStat(p) : killsStat(p),
      ]}
    >
      {shown?.share && (
        <div className="mb-3 grid w-full max-w-80 gap-1.5 text-label font-medium">
          <span className="flex items-baseline justify-between gap-3">
            {shown.label}
            <span className="text-positive">{percentText(shown.share)}</span>
          </span>
          <ShareBar share={shown.share} />
          <span className="text-caption text-muted-foreground">{shown.why}</span>
        </div>
      )}
      {styles.some((s) => s !== shown) && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {styles
            .filter((s) => s !== shown)
            .map((s) => (
              <li key={s.key} className="text-label font-medium">
                <Hint tip={s.why}>{s.label}</Hint>
              </li>
            ))}
        </ul>
      )}
    </Hero>
  )
}

export function BeforeBlock({ p }: { p: Player }) {
  const links = useLinks()
  return (
    <Block
      mark="pin"
      title="Agents on past teams"
      lead={`${p.name}'s agents with other teams.`}
      sub="History only: it does not count for the forecasts or for this team's numbers."
    >
      <PastLine p={p} unit="maps" />
      <ul className="grid grid-cols-2 gap-2 @lg:grid-cols-5">
        {p.before.slice(0, BEFORE).map((a) => (
          <li key={a.agent}>
            <PhotoTile
              go={links.agent(a.agent)}
              tip={shareCard(capitalise(a.agent), a.games, {
                unit: 'maps',
                sub: 'With other teams',
                rows: [shareRow('Won', a.won)],
              })}
              art={<AgentArt name={a.agent} />}
              name={capitalise(a.agent)}
              share={a.games}
              unit="maps"
              bar
              className="min-h-44"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}

type AgentTileProps = { p: Player; a: AgentRate; tag?: string }

export function AgentTile({ p, a, tag }: AgentTileProps) {
  const team = useRouteTeam() ?? ''
  const { window, map } = usePageSearch()
  const won = numberOf(a.won, 'maps won')
  const where = map ?? bestWorst(p.maps).best?.map
  return (
    <PictureTile
      name="Also plays"
      tag={tag}
      call={{
        page: teamTarget(team, 'players', { window, map, player: p.name, agent: a.agent }),
        title: capitalise(a.agent),
        ...won,
        word: 'won',
        league: (
          <>
            Picked <Accent>{shareText(a.games, 'maps')}</Accent>, K/D <Accent>{kdText(a)}</Accent>
          </>
        ),
        ground: where && <MapArt map={where} />,
        art: (
          <img
            src={portrait(a.agent)}
            alt=""
            className="absolute -top-6 left-1/2 h-[270%] max-w-none -translate-x-1/2"
          />
        ),
      }}
    />
  )
}

type GunProps = {
  g: { weapon: string; rounds: ShareValue; kind?: string }
  p: Player
  map?: string
  linked: boolean
}

const GUN_ROW = 'flex min-h-16 items-center gap-3 rounded-md bg-foreground/4 px-3 py-2 @sm:gap-4'

function GunRow({ g, p, map, linked }: GunProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const unit = g.kind ? (KIND_WORD[g.kind] ?? 'rounds') : 'kills'
  const kills = p.weapon_kills?.find((k) => k.weapon === g.weapon)?.kills
  const card = shareCard(capitalise(g.weapon), g.rounds, {
    unit,
    rows: g.kind && kills ? [shareRow('Kills with it', kills, { unit: 'kills' })] : [],
  })
  const row = (
    <>
      <span className="flex w-16 shrink-0 justify-center @sm:w-28 [&>*]:max-w-full">
        <Gun weapon={g.weapon} width={96} />
      </span>
      <span className="flex min-w-0 grow flex-wrap items-baseline justify-between gap-x-4 tabular-nums">
        <span className="font-semibold">{capitalise(g.weapon)}</span>
        <Share share={g.rounds} unit={unit} percent compact />
      </span>
    </>
  )
  return (
    <li>
      {linked ? (
        <Link
          {...teamTarget(team, 'operator', { window, map, weapon: g.weapon, player: p.name })}
          {...tipOn(card)}
          className={cn(
            GUN_ROW,
            'hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring',
          )}
        >
          {row}
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      ) : (
        <div tabIndex={0} {...tipOn(card)} className={GUN_ROW}>
          {row}
        </div>
      )}
    </li>
  )
}

type PlayerGunsProps = { p: Player; styles: Style[]; map?: string; linked: boolean }

export function PlayerGuns({ p, styles, map, linked }: PlayerGunsProps) {
  const held = [
    ...gunsOf(p, 'rifle').slice(0, 1),
    ...(styles.some((s) => s.key === 'sniper') ? snipersOf(p) : []),
    ...specialPistols(p),
  ]
  const guns: GunProps['g'][] = held.length
    ? held
    : playerGuns(p, BuyKind.full)
        .slice(0, MOST)
        .map(({ weapon, share }) => ({ weapon, rounds: share }))
  if (guns.length === 0) return null
  return (
    <Block
      mark="crosshair"
      title={`Guns of ${p.name}`}
      lead={linked && 'Press one to open it on Weapons.'}
      sub={held.length ? 'Out of their rounds with a gun of that kind.' : 'Out of all their kills.'}
    >
      <ul className="grid gap-2">
        {guns.map((g) => (
          <GunRow key={g.weapon} g={g} p={p} map={map} linked={linked} />
        ))}
      </ul>
    </Block>
  )
}

export const PlayerPlaces = ({ p, map }: { p: Player; map?: string }) => (
  <Block mark="pin" title={`Best spots of ${p.name}`}>
    <div className="flex h-full flex-col gap-4">
      <Places p={p} oneMap={!!map} />
      <SidesLine p={p} />
    </div>
  </Block>
)
