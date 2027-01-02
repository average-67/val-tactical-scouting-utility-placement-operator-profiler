import { Side } from '@/api/generated'
import type { OperatorOut, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { Hero } from '@/components/shared/cards/hero'
import { Block } from '@/components/shared/layout/block'
import type { Line } from '@/components/shared/layout/block'
import { Share, withCounts } from '@/components/shared/charts/share'
import { AgentArt, AgentIcon } from '@/components/shared/pictures/agent-icon'
import { AgentName, PlayerName } from '@/components/shared/layout/names'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { SquareLines, Squares } from '@/components/shared/charts/squares'
import { HEAD_FLAG, PlayerFlag } from '@/components/shared/pictures/player-flag'
import { MapSide } from '@/components/map/use-map-view'
import { SideIcon } from '@/components/players/player-tables'
import { useSideSearch } from '@/components/map/use-side-search'
import { usePick } from '@/hooks/address/use-pick'
import { splash } from '@/lib/game/head-art'
import { AGENTS, portrait } from '@/lib/game/val-assets'
import { mapWithMost } from '@/lib/stats/totals'
import { sumShares } from '@/lib/stats/shapes'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { agentKey, capitalise, mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { gunLine } from './fights-data'
import { ALL, layeredGun, type PickedGun } from '@/components/operator/guns/use-gun-map'
import { buyRows, handsChanged, holderLine, stat } from './operator-data'
import { GunArt } from '@/components/shared/pictures/icons'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import type { ReactNode } from 'react'

type WeaponHeroProps = { g: PickedGun; map?: string; agent?: string; player?: string; line?: Line }

export function WeaponHero({ g, map, agent: role, player: one, line }: WeaponHeroProps) {
  const { row } = useAccuracyRows()
  const { lineup } = useLineup()
  const { o, held, thin } = g
  const splits = !!layeredGun(g.gun)
  const agent = splits ? role : undefined
  const player = splits ? one : undefined
  const whole = !splits && lineup.some((p) => p.name === one) && (
    <>
      {' '}
      These are the team's numbers. {one}'s own are in "Guns of {one}" below.
    </>
  )
  const gun = capitalise(g.gun)
  if (!o || !held || thin) {
    return <UnheldWeaponHero g={g} map={map} gun={gun} whole={whole} />
  }
  return (
    <HeldWeaponHero
      o={o}
      gun={gun}
      pictured={g.gun}
      map={map}
      agent={agent}
      player={player}
      line={line}
      row={row}
      whole={whole}
    />
  )
}

type UnheldWeaponHeroProps = { g: PickedGun; map?: string; gun: string; whole: ReactNode }

function UnheldWeaponHero({ g, map, gun, whole }: UnheldWeaponHeroProps) {
  const { o, held, kills, fights } = g
  const said =
    map && !held && fights
      ? gunLine(kills, g.gun === ALL ? undefined : g.gun, map, fights.ranges)
      : undefined
  const shown = g.gun === ALL ? (kills[0]?.gun ?? 'vandal') : g.gun
  const rounds = o && sumShares([o.hold.attacker, o.hold.defender])
  return (
    <Hero
      mark="crosshair"
      title={said ? `Top gun on ${mapTitle(map!)}` : 'Rare gun'}
      name={capitalise(shown)}
      ground={map && splash(map)}
      art={<GunArt gun={shown} />}
      stats={
        said && [
          stat('Of their gun kills', said.kills, 'kills'),
          ...(said.close.total ? [stat('From under 15 m', said.close, 'kills')] : []),
        ]
      }
      said={
        said ? (
          <>
            {said.lead}
            {whole}
          </>
        ) : held && rounds ? (
          <>
            Held in <Share share={rounds} unit="rounds" percent compact /> of rounds, too few to say
            who holds it and where.
          </>
        ) : (
          `Nobody held the ${gun} in this window.`
        )
      }
    />
  )
}

type HolderNameProps = { who?: string | null; agent?: string; gun: string; map?: string }

function HolderName({ who, agent, gun, map }: HolderNameProps) {
  if (!who) return agent ? <AgentName name={agent} map={map} /> : gun
  return (
    <span className="flex items-center gap-x-3">
      <PlayerFlag handle={who} className={HEAD_FLAG} />
      <span className="min-w-0">
        <PlayerName name={who} map={map} />
      </span>
    </span>
  )
}

type HeldWeaponHeroProps = {
  o: OperatorOut
  gun: string
  pictured: string
  map?: string
  agent?: string
  player?: string
  line?: Line
  row: ReturnType<typeof useAccuracyRows>['row']
  whole: ReactNode
}

function HeldWeaponHero({
  o,
  gun,
  pictured,
  map,
  agent,
  player,
  line,
  row,
  whole,
}: HeldWeaponHeroProps) {
  const on = agent ?? o.by_agent?.[0]?.agent
  const who = player ?? (agent ? undefined : o.main_holder)
  const said = line ?? holderLine(o, gun, { agent, player })
  const where = map ?? mapWithMost(o.by_map, (m) => m.hold.count)
  return (
    <Hero
      mark="scope"
      title={`${gun} ${agent && !who ? 'agent' : 'player'}`}
      sub="Rounds held at the end of the buy phase."
      name={<HolderName who={who} agent={agent} gun={gun} map={map} />}
      note={
        who &&
        on && (
          <>
            {agent ? 'On' : 'Most often on'} <AgentName name={on} map={map} />
          </>
        )
      }
      test={
        line && gun === 'Operator' && <HoldsUp row={row('operator_timing_windows')} unit="rounds" />
      }
      ground={where && splash(where)}
      figure={on && AGENTS.has(agentKey(on)) ? portrait(on) : undefined}
      art={on ? undefined : <GunArt gun={pictured} />}
      stats={[
        stat('Won with it', o.won_with, 'rounds', o.league_won_with),
        stat('Won without', o.won_without, 'rounds', o.league_won_without),
        stat('First duels won', o.opening_duels, 'duels', o.league_opening_duels),
      ]}
      said={
        said && (
          <>
            {line && withCounts(`${said.lead} `)}
            {withCounts(said.rest)}
            {whole}
          </>
        )
      }
    />
  )
}

const TOP_AGENTS = 5

const wonRow = (h: { won_with: ShareValue }) =>
  shareRow('Won with it', h.won_with, { unit: 'rounds' })

type HolderBlockProps = { o: OperatorOut; gun: string; map?: string }

export function HolderBlock({ o, gun, map }: HolderBlockProps) {
  const links = useLinks()
  const { player, lineup } = useLineup()
  const mainOf = (name: string) => lineup.find((p) => p.name === name)?.agents[0]?.agent
  const { pick } = usePick('agent')
  const players = o.by_player ?? []
  const agents = (o.by_agent ?? []).slice(0, TOP_AGENTS)
  const passed = handsChanged(o)
  return (
    <Block
      mark="scope"
      title={`${gun} by player`}
      sub="Rounds held at the end of the buy phase."
      lead="Press a player or an agent to open their page. Dark part of a bar: rounds they lost with it."
    >
      <div className="fill flex flex-col gap-5">
        {agents.length > 0 && (
          <ul className="grid h-auto! grow grid-cols-2 content-stretch! gap-2 @md:grid-flow-col @md:auto-cols-fr @md:grid-cols-none [&>:last-child:nth-child(odd)]:@max-md:col-span-2">
            {agents.map((a) => (
              <li key={a.agent}>
                <PhotoTile
                  go={links.agent(a.agent, map)}
                  tip={shareCard(capitalise(a.agent), a.held, {
                    unit: 'rounds',
                    sub: 'Rounds held',
                    rows: [wonRow(a)],
                  })}
                  art={<AgentArt name={a.agent} />}
                  name={capitalise(a.agent)}
                  share={a.held}
                  unit="rounds"
                  bar
                  on={a.agent === pick}
                  className="min-h-44"
                />
              </li>
            ))}
          </ul>
        )}
        <BarList
          refName="none"
          items={players.map((r) => ({
            key: r.player,
            label: r.player,
            icon: <AgentIcon name={mainOf(r.player) ?? r.player} player={r.player} size={32} />,
            share: r.held,
            won: r.won_with,
            link: player(r.player, map),
            rows: [wonRow(r)],
          }))}
        />
        {passed.total > 0 && (
          <p className="text-muted-foreground">
            Passed between players on <Share share={passed} unit="maps" percent /> of maps with it
          </p>
        )}
      </div>
    </Block>
  )
}

type HoldTimesProps = { o: OperatorOut; gun: string; side?: Side; pickable: boolean }

export function HoldTimes({ o, gun, side, pickable }: HoldTimesProps) {
  const onSide = useSideSearch()
  return (
    <Block
      mark="credits"
      title={`${gun} by side and buy`}
      lead={pickable ? 'Press a side to see only its rounds.' : undefined}
      sub="Rounds held at the end of the buy phase."
      few="rounds"
    >
      <div className="fill flex flex-col justify-between gap-6">
        <div className="grid h-auto! grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
          {[Side.attacker, Side.defender].map((s) => (
            <Squares
              key={s}
              label={SIDE_LABEL[s]}
              share={o.hold[s]}
              league={o.league_hold[s]}
              unit="rounds"
              mark={<SideIcon side={s} />}
              look={s === Side.attacker ? 'bg-side-1' : 'bg-side-2'}
              ink={s === Side.attacker ? 'text-side-1' : 'text-side-2'}
              on={pickable && side === s}
              onPick={pickable ? () => onSide(side === s ? MapSide.both : s) : undefined}
            />
          ))}
        </div>
        <SquareLines label={`${gun} by buy`} unit="rounds" items={buyRows(o)} />
      </div>
    </Block>
  )
}
