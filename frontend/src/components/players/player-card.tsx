import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { GunPick, Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoPicture } from '@/components/shared/go'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { Hint } from '@/components/shared/hint'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { countText, isSmall, numberOf, percentText, shareText, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips'
import { capitalise, SIDE_LABEL } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import {
  bestWorst,
  detailMaps,
  gunsOf,
  kdText,
  KIND_WORD,
  perMap,
  perRound,
  sideCard,
  snipersOf,
  specialPistols,
} from './fights-data'
import type { Fought, Style } from './fights-data'
import { Places, SideIcon, SidesLine } from './player-tables'

const MOST = 3
const NONE = { count: 0, total: 0 }

const agentCard = (a: Fought['agents'][number]): TipCard => {
  const role = roleOf(a.agent)
  const row = (name: string, s: ShareValue) => ({
    name,
    value: percentText(s),
    note: xOfN(s, 'maps'),
    few: isSmall(s),
  })
  return {
    title: capitalise(a.agent),
    sub: role && ROLE_NAME[role],
    picture: <AgentIcon name={a.agent} size={36} />,
    unit: 'maps',
    rows: [row('Played', a.games), ...(a.won ? [row('Won', a.won)] : [])],
  }
}

const kdCard = (p: Fought): TipCard => {
  const f = p.fights
  const each = perMap(f, detailMaps(p))
  return {
    title: 'K/D',
    sub: 'Kills for each death',
    value: kdText(f),
    count: unitCount(detailMaps(p), 'maps'),
    rows: (['Kills', 'Deaths', 'Assists'] as const).map((name, i) => ({
      name,
      value: countText([f.kills, f.deaths, f.assists][i]!),
      note: `${each[i]} a map`,
    })),
  }
}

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

type PlayerHeroProps = { p: Fought; styles: Style[]; map?: string }

/** The player picked, on the agent they play most: what they are known for, and how they fight. */
export function PlayerHero({ p, styles, map }: PlayerHeroProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  const f = p.fights
  const main = p.agents[0]
  const role = main && roleOf(main.agent)
  const where = map ?? bestWorst(p.maps).best?.map
  return (
    <Hero
      mark="crosshair"
      title={role ? ROLE_NAME[role] : 'No main role'}
      lead="On the agent they play most."
      name={
        <span className="flex flex-wrap items-center gap-x-3">
          {p.name}
          <span className="flex items-center text-section tracking-normal">
            <PlayerFlag handle={p.name} />
          </span>
        </span>
      }
      note={
        main && (
          <span className="mt-1 inline-flex gap-2 align-middle">
            {p.agents.slice(0, MOST).map((a) => (
              <span key={a.agent} className="flex" {...tipOn(agentCard(a))}>
                <GoPicture
                  go={links.agent(a.agent, map)}
                  label={capitalise(a.agent)}
                  className="lift shadow-none! hover:shadow-(--shadow-2)!"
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
          value: kdText(f),
          sample: unitCount(detailMaps(p), 'maps'),
          tip: kdCard(p),
        },
        {
          label: 'ADR',
          value: perRound(f),
          sample: unitCount(f.rounds, 'rounds'),
          tip: adrCard(p),
        },
        {
          label: 'KAST',
          ...numberOf(f.kast, 'rounds'),
          tip: sideCard('KAST', (x) => x.kast, p, {
            hint: 'Rounds with a kill, an assist, a survival or a trade within 5 s',
          }),
        },
      ]}
    >
      {styles.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {styles.map((s) => (
            <li key={s.key} className="text-label font-medium">
              <Hint tip={s.why}>{s.label}</Hint>
            </li>
          ))}
        </ul>
      )}
    </Hero>
  )
}

type AgentTileProps = { p: Fought; a: Fought['agents'][number] }

/** Another agent of theirs; it opens the page on that agent. */
export function AgentTile({ p, a }: AgentTileProps) {
  const team = useRouteTeam() ?? ''
  const { window, map } = usePageSearch()
  const won = numberOf(a.won ?? NONE, 'maps won')
  return (
    <PictureTile
      name="Also plays"
      call={{
        page: teamTarget(team, 'players', { window, map, player: p.name, agent: a.agent }),
        title: capitalise(a.agent),
        ...won,
        word: 'won',
        league: `Picked ${shareText(a.games, 'maps')}${a.fights ? `, K/D ${kdText(a.fights)}` : ''}`,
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

type GunProps = { g: GunPick; p: Fought; map?: string }

function GunRow({ g, p, map }: GunProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const unit = KIND_WORD[g.kind] ?? 'rounds'
  const kills = p.weapon_kills?.find((k) => k.weapon === g.weapon)?.kills
  const card = shareCard(capitalise(g.weapon), g.rounds, {
    unit,
    picture: <Gun weapon={g.weapon} width={72} />,
    rows: kills && [
      {
        name: 'Their kills with it',
        value: percentText(kills),
        note: xOfN(kills, 'kills'),
        few: isSmall(kills),
      },
    ],
  })
  return (
    <li>
      <Link
        {...teamTarget(team, 'operator', {
          window,
          map,
          weapon: g.weapon,
          player: p.name,
        })}
        {...tipOn(card)}
        className="flex min-h-16 items-center gap-3 rounded-md bg-foreground/4 px-3 py-2 hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring @sm:gap-4"
      >
        <span className="flex w-16 shrink-0 justify-center @sm:w-28 [&>*]:max-w-full">
          <Gun weapon={g.weapon} width={104} />
        </span>
        <span className="flex min-w-0 grow flex-wrap items-baseline justify-between gap-x-4 tabular-nums">
          <span className="font-semibold">{capitalise(g.weapon)}</span>
          <Share share={g.rounds} unit={unit} percent compact />
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )
}

type PlayerGunsProps = { p: Fought; styles: Style[]; map?: string }

export function PlayerGuns({ p, styles, map }: PlayerGunsProps) {
  const guns = [
    ...gunsOf(p, 'rifle').slice(0, 1),
    ...(styles.some((s) => s.key === 'sniper') ? snipersOf(p) : []),
    ...specialPistols(p),
  ]
  if (guns.length === 0) return null
  return (
    <Block
      mark="crosshair"
      title={`Guns of ${p.name}`}
      lead="Press one to see where they use it."
      sub="Out of their rounds with a gun of that kind."
    >
      <ul className="grid gap-2">
        {guns.map((g) => (
          <GunRow key={g.weapon} g={g} p={p} map={map} />
        ))}
      </ul>
    </Block>
  )
}

export const PlayerPlaces = ({ p, map }: { p: Fought; map?: string }) => (
  <Block mark="pin" title={`Where ${p.name} fights best`}>
    <div className="flex h-full flex-col gap-4">
      <Places p={p} oneMap={!!map} />
      <SidesLine p={p} />
    </div>
  </Block>
)
