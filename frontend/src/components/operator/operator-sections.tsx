import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Side } from '@/api/generated'
import type { OperatorOut, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Hero } from '@/components/shared/hero'
import { Block } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { SideDot } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { PickIcon } from '@/components/shared/pick-icon'
import { PlayerFlag } from '@/components/shared/player-flag'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { usePick } from '@/hooks/use-pick'
import { splash } from '@/lib/game/head-art'
import { AGENTS, portrait, weaponImage } from '@/lib/game/val-assets'
import { numberOf, sumShares } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { agentKey, capitalise, mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { gunLine } from './fights-data'
import { ALL, type PickedGun } from './use-gun-map'
import { buyRows, handsChanged, holderLine, mapNumberRows } from './operator-data'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'

const GunArt = ({ gun }: { gun: string }) => (
  <img
    src={weaponImage(gun)}
    alt=""
    className="absolute inset-0 m-auto w-11/12 max-w-[30rem] -rotate-12 drop-shadow-[0_18px_24px_rgb(0_0_0/0.6)]"
  />
)

const stat = (label: string, share: ShareValue, unit: string, league?: ShareValue | null) => ({
  label,
  ...numberOf(share, unit),
  tip: tip(label, gamesLine(share, unit), againstLine(share, league, 'the league', unit)),
})

type WeaponHeroProps = { g: PickedGun; map?: string; agent?: string; player?: string; line?: Line }

/** The gun of the page: who holds it and what it wins them. */
export function WeaponHero({ g, map, agent, player, line }: WeaponHeroProps) {
  const { row } = useAccuracyRows()
  const { o, held, thin, kills, fights } = g
  const gun = capitalise(g.gun)
  if (!o || !held || thin) {
    const said =
      map && !held && fights
        ? gunLine(kills, g.gun === ALL ? undefined : g.gun, map, fights.ranges)
        : undefined
    const shown = g.gun === ALL ? (kills[0]?.gun ?? 'vandal') : g.gun
    const rounds = o && sumShares([o.hold.attacker, o.hold.defender])
    return (
      <Hero
        mark="crosshair"
        title={said ? `Their gun on ${mapTitle(map!)}` : 'A gun they rarely hold'}
        name={capitalise(shown)}
        ground={map && splash(map)}
        art={<GunArt gun={shown} />}
        stats={
          said && [
            stat('Of their gun kills', said.kills, 'kills'),
            ...(said.close.total ? [stat('From under 15 m', said.close, 'kills')] : []),
          ]
        }
      >
        {said ? (
          said.lead
        ) : held && rounds ? (
          <>
            Held in <Share share={rounds} unit="rounds" />, too few to say who holds it and where.
          </>
        ) : (
          `Nobody held the ${gun} in this window.`
        )}
      </Hero>
    )
  }
  const on = agent ?? o.by_agent?.[0]?.agent
  const who = player ?? (agent ? undefined : o.main_holder)
  const said = line ?? holderLine(o, gun, { agent, player })
  return (
    <Hero
      mark="scope"
      title={`Their ${gun} player`}
      sub="Rounds held at the end of the buy phase."
      name={who ?? (agent ? capitalise(agent) : gun)}
      note={on && `Most often on ${capitalise(on)}`}
      test={
        line && gun === 'Operator' && <HoldsUp row={row('operator_timing_windows')} unit="rounds" />
      }
      ground={map && splash(map)}
      figure={on && AGENTS.has(agentKey(on)) ? portrait(on) : undefined}
      art={on ? undefined : <GunArt gun={g.gun} />}
      stats={[
        stat('Won with it', o.won_with, 'rounds', o.league_won_with),
        stat('Won without', o.won_without, 'rounds', o.league_won_without),
        stat('First duels won', o.opening_duels, 'duels', o.league_opening_duels),
      ]}
    >
      {said && (
        <>
          {line && `${said.lead} `}
          {said.rest}
        </>
      )}
    </Hero>
  )
}

const TOP_AGENTS = 5

type HolderBlockProps = { o: OperatorOut; gun: string; side?: Side }

export function HolderBlock({ o, gun, side }: HolderBlockProps) {
  const onSide = useSideSearch()
  const navigate = useNavigate()
  const { pick } = usePick('agent')
  const players = o.by_player ?? []
  const agents = (o.by_agent ?? []).slice(0, TOP_AGENTS)
  const passed = handsChanged(o)
  return (
    <Block
      mark="scope"
      title={`Who holds the ${gun}?`}
      sub="Rounds held at the end of the buy phase."
      lead="Tap a player to see only their rounds."
    >
      <div className="grid gap-x-10 gap-y-6 @3xl:grid-cols-2">
        <div>
          <BarList
            refName="none"
            onPick={(p) =>
              navigate({
                to: '.',
                search: (s) => ({ ...s, player: s.player === p ? undefined : p }),
              })
            }
            items={players.map((r) => ({
              key: r.player,
              label: r.player,
              icon: <PlayerFlag handle={r.player} className="mr-0" />,
              share: r.held,
              hint: `Won with it: ${gamesLine(r.won_with, 'rounds')}\nFirst duels won: ${gamesLine(r.opening_duels, 'duels')}`,
            }))}
          />
          {passed.total > 0 && (
            <p className="mt-3 text-muted-foreground">
              Passed between players on <Share share={passed} unit="maps" />
            </p>
          )}
          {agents.length > 0 && (
            <div className="mt-3 border-t border-border pt-3">
              <BarList
                hl={pick}
                refName="none"
                items={agents.map((a) => ({
                  key: a.agent,
                  label: capitalise(a.agent),
                  icon: <PickIcon kind="agent" name={a.agent} size={22} />,
                  share: a.held,
                }))}
              />
            </div>
          )}
        </div>
        <div className="space-y-5">
          <Rates title="How often they have it">
            <BarList
              hl={side}
              onPick={(k) => onSide(side === k ? MapSide.both : k)}
              items={[Side.attacker, Side.defender].map((s) => ({
                key: s,
                label: SIDE_LABEL[s],
                icon: <SideDot side={s} />,
                share: o.hold[s],
                ref: o.league_hold[s],
              }))}
            />
            <BarList refName="none" items={[...buyRows(o), ...mapNumberRows(o)]} />
          </Rates>
        </div>
      </div>
    </Block>
  )
}

const Rates = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h3 className="mb-2 text-label text-muted-foreground">{title}</h3>
    {children}
  </div>
)
