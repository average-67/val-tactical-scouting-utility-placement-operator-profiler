import { useCarry } from '@/lib/nav/carry'
import { Link, useNavigate } from '@tanstack/react-router'
import { useRouteTeam } from '@/hooks/use-teams'
import { Side } from '@/api/generated'
import type { OperatorOut, Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, KpiStrip, Note, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import { PickIcon } from '@/components/shared/pick-icon'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { Kpi } from '@/components/shared/viz'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { usePick } from '@/hooks/use-pick'
import { useTop } from '@/hooks/use-top'
import { portrait } from '@/lib/game/val-assets'
import { mapTitle, capitalise, SIDE_LABEL } from '@/lib/text/format'
import { buyRows, holderAgentOf, mapsByHold, operatorLines } from './operator-data'
import type { OperatorKpi } from './operator-data'
import { AgentMaps, AgentMapsCount } from './operator-visuals'

type HolderAgent = ReturnType<typeof holderAgentOf>

type OperatorVerdictProps = {
  o: OperatorOut
  gun: string
  weapon: Weapon
  holderAgent: HolderAgent
  // the spec sentence, first when a map is chosen
  lead?: Line
}

export function OperatorVerdict({ o, gun, weapon, holderAgent, lead }: OperatorVerdictProps) {
  return (
    <Verdict
      compact
      lines={[...(lead ? [lead] : []), ...operatorLines(o, gun)]}
      empty={`No clear ${gun} pattern: little holding, or no clear gap in wins or opening duels.`}
      image={
        holderAgent ? (
          <img
            src={portrait(holderAgent.agent)}
            alt=""
            className="h-full max-h-40 object-contain"
          />
        ) : (
          <WeaponImage weapon={weapon} width={320} />
        )
      }
    />
  )
}

type HolderBlockProps = {
  o: OperatorOut
  gun: string
  weapon: Weapon
  side?: Side
  holderAgent: HolderAgent
}

export function HolderBlock({ o, gun, weapon, side, holderAgent }: HolderBlockProps) {
  const onSide = useSideSearch()
  const buys = buyRows(o)
  const { pick } = usePick('agent')
  return (
    <Block
      title="Who holds it?"
      sub="Main holder over the window, from the buy phase of each round"
    >
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-section font-semibold">
          {(o.main_holder ?? '?').slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <div className="text-section font-semibold">{o.main_holder ?? 'Nobody'}</div>
          {holderAgent && (
            <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
              <AgentIcon name={capitalise(holderAgent.agent)} size={20} /> {gun} rounds on{' '}
              <AgentMapsCount agent={holderAgent.agent}>
                {capitalise(holderAgent.agent)}
              </AgentMapsCount>
              : <Share share={holderAgent.held} unit="rounds" percent />
            </div>
          )}
        </div>
        <span className="ml-auto hidden sm:block">
          <WeaponImage weapon={weapon} width={150} />
        </span>
      </div>
      <div className="mt-5 border-t border-border pt-4">
        <BarList
          hl={side}
          refName="league"
          onPick={(k) => onSide(side === k ? MapSide.both : k)}
          items={[
            {
              key: Side.attacker,
              label: SIDE_LABEL[Side.attacker],
              icon: <SideDot side={Side.attacker} />,
              share: o.hold.attacker,
              ref: o.league_hold.attacker,
            },
            {
              key: Side.defender,
              label: SIDE_LABEL[Side.defender],
              icon: <SideDot side={Side.defender} />,
              share: o.hold.defender,
              ref: o.league_hold.defender,
            },
          ]}
        />
        {buys.length > 0 && <BarList refName="none" items={buys} />}
      </div>
      {!!o.by_agent?.length && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="mb-2 text-label text-muted-foreground">
            On which agent: share of the rounds they held it
          </div>
          <BarList
            hl={pick}
            refName="none"
            items={o.by_agent.map((a) => ({
              key: a.agent,
              label: <AgentMaps agent={a.agent} />,
              icon: <PickIcon kind="agent" name={a.agent} size={22} />,
              share: a.held,
            }))}
          />
        </div>
      )}
    </Block>
  )
}

type KpiTilesProps = { kpis: OperatorKpi[] }

export function KpiTiles({ kpis }: KpiTilesProps) {
  const tiles = kpis.map((k) => <Kpi key={k.label} {...k} />)
  return tiles.length > 2 ? (
    <KpiStrip>{tiles}</KpiStrip>
  ) : (
    <div className="mt-4 grid grid-cols-2 gap-4">{tiles}</div>
  )
}

type PayoffBlockProps = { o: OperatorOut; gun: string }

export function PayoffBlock({ o, gun }: PayoffBlockProps) {
  return (
    <Block
      title={`Does the ${gun} pay off?`}
      sub="Share of rounds won; the tick marks every other team"
    >
      <BarList
        items={[
          { key: 'with', label: 'Won with it', share: o.won_with, ref: o.league_won_with },
          {
            key: 'without',
            label: 'Won without it',
            share: o.won_without,
            ref: o.league_won_without,
          },
          {
            key: 'duel',
            label: 'Opening duels won',
            share: o.opening_duels,
            ref: o.league_opening_duels,
          },
        ]}
        refName="league"
      />
    </Block>
  )
}

type MapsHeldBlockProps = { o: OperatorOut; gun: string }

// the page's map picker: where they hold and kill needs one map
export function MapsHeldBlock({ o, gun }: MapsHeldBlockProps) {
  const navigate = useNavigate()
  const team = useRouteTeam() ?? ''
  const maps = useTop(mapsByHold(o), 10)
  return (
    <Block
      title="Which maps do they hold it on?"
      sub={`Rounds with the ${gun} held, most rounds first. Pick a map to see where they hold and where they kill on it`}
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
        onPick={(map) => {
          useCarry.getState().set('map', map)
          void navigate({ to: '.', search: (s) => ({ ...s, map }) })
        }}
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
