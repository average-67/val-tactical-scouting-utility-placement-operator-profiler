import { usePickMap } from '@/hooks/use-pick'
import type { ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useRouteTeam } from '@/hooks/use-teams'
import { Side } from '@/api/generated'
import type { OperatorOut, Weapon } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Note, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { PickIcon } from '@/components/shared/pick-icon'
import { PlayerFlag } from '@/components/shared/player-flag'
import { MapImage } from '@/components/shared/map-image'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { usePick } from '@/hooks/use-pick'
import { useTop } from '@/hooks/use-top'
import { gamesLine } from '@/lib/stats/tip'
import { mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { buyRows, handsChanged, holderLine, mapNumberRows, mapsByHold } from './operator-data'
import { capitalise } from '@/lib/text/format'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { HistoryPopover } from '@/components/shared/history-popover'

type OperatorVerdictProps = {
  o: OperatorOut
  gun: string
  lead?: Line
  agent?: string
  player?: string
}

export const OperatorVerdict = ({ o, gun, lead, agent, player }: OperatorVerdictProps) => {
  const { row } = useAccuracyRows()
  return (
    <Verdict
      line={lead ?? holderLine(o, gun, { agent, player })}
      empty={`Nobody held the ${gun} in this window.`}
    >
      {lead && gun === 'Operator' && <HoldsUp row={row('operator_timing_windows')} unit="rounds" />}
    </Verdict>
  )
}

type HolderBlockProps = { o: OperatorOut; gun: string; weapon: Weapon; side?: Side }

export function HolderBlock({ o, gun, weapon, side }: HolderBlockProps) {
  const onSide = useSideSearch()
  const navigate = useNavigate()
  const { pick } = usePick('agent')
  const players = o.by_player ?? []
  const agents = o.by_agent ?? []
  const passed = handsChanged(o)
  return (
    <Block
      mark="scope"
      title={`Who holds the ${gun}?`}
      sub="Rounds held at the end of the buy phase."
      lead="Tap a player to see only their rounds."
    >
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <div>
          <WeaponImage weapon={weapon} width={170} className="mb-4" />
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
                  name: capitalise(a.agent),
                  label: (
                    <HistoryPopover
                      title={`Maps played on ${capitalise(a.agent)}`}
                      extra={{ agent: a.agent, how: 'played' }}
                    >
                      {capitalise(a.agent)}
                    </HistoryPopover>
                  ),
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
          <Rates title="Does it win them rounds?">
            <BarList
              items={[
                {
                  key: 'with',
                  label: 'Rounds won with',
                  share: o.won_with,
                  ref: o.league_won_with,
                },
                {
                  key: 'without',
                  label: 'Rounds won without',
                  share: o.won_without,
                  ref: o.league_won_without,
                },
                {
                  key: 'duel',
                  label: 'First duels won',
                  share: o.opening_duels,
                  ref: o.league_opening_duels,
                },
              ]}
            />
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

type MapsHeldBlockProps = { o: OperatorOut; gun: string }

export function MapsHeldBlock({ o, gun }: MapsHeldBlockProps) {
  const pickMap = usePickMap()
  const team = useRouteTeam() ?? ''
  const maps = useTop(mapsByHold(o), 10)
  return (
    <Block
      mark="scope"
      title="Which maps do they hold it on?"
      sub={`Rounds with the ${gun} held, most rounds first.`}
      lead="Pick a map to see where they hold it and where they kill from."
    >
      {maps.rows.length === 0 && (
        <Note>
          The map list is not split by player.{' '}
          <Link
            to="/teams/$team/map"
            params={{ team }}
            search={(x) => ({ ...x, from: '/operator' as const })}
            className="text-accent-text underline"
          >
            Choose a map
          </Link>{' '}
          to see where they hold and where they kill on it.
        </Note>
      )}
      <BarList
        refName="none"
        onPick={pickMap}
        items={maps.rows.map((m) => ({
          key: m.map,
          label: mapTitle(m.map),
          icon: <MapImage map={m.map} width={44} height={20} />,
          share: m.hold,
        }))}
      />
      {maps.toggle}
    </Block>
  )
}
