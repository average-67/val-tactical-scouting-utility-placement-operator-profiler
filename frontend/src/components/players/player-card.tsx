import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { GunPick } from '@/api/generated'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { Tip } from '@/components/shared/hint'
import { Gun, RoleIcon } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { numberOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import {
  bestWorst,
  detailMaps,
  gunsOf,
  kdText,
  perMap,
  perRound,
  snipersOf,
  specialPistols,
} from './fights-data'
import type { Fought, Style } from './fights-data'
import { Places, Rounds, SidesLine } from './player-tables'

const NONE = { count: 0, total: 0 }
const KIND_WORD: Record<string, string> = {
  rifle: 'rifle rounds',
  pistol: 'pistol rounds',
  sniper: 'sniper rounds',
}

type PlayerHeroProps = { p: Fought; styles: Style[]; map?: string }

/** The player picked, on the agent they play most: what they are known for, and how they fight. */
export function PlayerHero({ p, styles, map }: PlayerHeroProps) {
  const { row } = useAccuracyRows()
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
            <PlayerRegion handle={p.name} />
          </span>
        </span>
      }
      note={
        main && (
          <>
            <RoleIcon agent={main.agent} size={14} />
            {capitalise(main.agent)} on {xOfN(main.games, 'maps')}
            {main.won && `, won ${xOfN(main.won, 'of them')}`}
          </>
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
          sample: `${detailMaps(p)} maps`,
          tip: `${f.kills} kills, ${f.deaths} deaths, ${f.assists} assists: ${perMap(f, detailMaps(p)).join(' / ')} a map`,
        },
        {
          label: 'ADR',
          value: perRound(f),
          sample: `${f.rounds} rounds`,
          tip: `Average damage to the other team a round, ${f.rounds} rounds`,
        },
        {
          label: 'KAST',
          value: solid(f.kast) ? percentText(f.kast) : '—',
          sample: xOfN(f.kast, 'rounds'),
          tip: 'KAST: rounds with a kill, an assist, survived, or traded within 5 s',
        },
      ]}
    >
      {styles.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {styles.map((s) => (
            <li key={s.key}>
              <Tip tip={s.why}>
                <span
                  tabIndex={0}
                  className="inline-block rounded-sm bg-foreground/12 px-2.5 py-1 text-label font-medium"
                >
                  {s.label}
                </span>
              </Tip>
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
  return (
    <PictureTile
      name="Also plays"
      call={{
        page: teamTarget(team, 'players', { window, map, player: p.name, agent: a.agent }),
        title: capitalise(a.agent),
        ...numberOf(a.won ?? NONE, 'maps won'),
        league: `On ${xOfN(a.games, 'maps')}${a.fights ? `, K/D ${kdText(a.fights)}` : ''}`,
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

type GunProps = { g: GunPick; player: string; map?: string }

function GunRow({ g, player, map }: GunProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  return (
    <li>
      <Link
        {...teamTarget(team, 'operator', { window, map, weapon: g.weapon, player })}
        className="press grid min-h-16 grid-cols-[7rem_1fr_auto_auto] items-center gap-4 rounded-md bg-foreground/4 px-3 py-2 no-underline! hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="flex justify-center">
          <Gun weapon={g.weapon} width={104} />
        </span>
        <span className="font-semibold">{capitalise(g.weapon)}</span>
        <Rounds share={g.rounds} unit={KIND_WORD[g.kind] ?? 'rounds'} />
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
      lead="Pick one to see where they use it."
      sub="Out of their rounds with a gun of that kind."
    >
      <ul className="grid gap-2">
        {guns.map((g) => (
          <GunRow key={g.weapon} g={g} player={p.name} map={map} />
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
