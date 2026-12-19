import { useNavigate } from '@tanstack/react-router'
import { Side } from '@/api/generated'
import type { OperatorOut, Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, KpiStrip, Verdict } from '@/components/shared/layout'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { Kpi } from '@/components/shared/viz'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { useTop } from '@/hooks/use-top'
import { portrait } from '@/lib/game/val-assets'
import { mapTitle, capitalise, SIDE_LABEL } from '@/lib/text/format'
import { buyRows, holderAgentOf, mapsByHold, operatorLines } from './operator-data'
import type { OperatorKpi } from './operator-data'

type HolderAgent = ReturnType<typeof holderAgentOf>

type OperatorVerdictProps = {
  o: OperatorOut
  gun: string
  weapon: Weapon
  holderAgent: HolderAgent
}

export function OperatorVerdict({ o, gun, weapon, holderAgent }: OperatorVerdictProps) {
  return (
    <Verdict
      compact
      lines={operatorLines(o, gun)}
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
              {capitalise(holderAgent.agent)}: <RateText rate={holderAgent.held} />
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
          refName="none"
          onPick={(k) => onSide(side === k ? MapSide.both : k)}
          items={[
            {
              key: Side.attacker,
              label: SIDE_LABEL[Side.attacker],
              icon: <SideDot side={Side.attacker} />,
              rate: o.hold.attacker,
            },
            {
              key: Side.defender,
              label: SIDE_LABEL[Side.defender],
              icon: <SideDot side={Side.defender} />,
              rate: o.hold.defender,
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
            refName="none"
            items={o.by_agent.map((a) => ({
              key: a.agent,
              label: capitalise(a.agent),
              icon: <AgentIcon name={capitalise(a.agent)} size={20} />,
              rate: a.held,
            }))}
          />
        </div>
      )}
    </Block>
  )
}

type KpiTilesProps = { kpis: OperatorKpi[] }

export function KpiTiles({ kpis }: KpiTilesProps) {
  const tiles = kpis.filter((k) => !k.rate.hidden).map((k) => <Kpi key={k.label} {...k} />)
  const hidden = kpis.filter((k) => k.rate.hidden)
  return (
    <>
      {tiles.length > 2 ? (
        <KpiStrip>{tiles}</KpiStrip>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4">{tiles}</div>
      )}
      {hidden.length > 0 && (
        <p className="mt-2 text-label text-faint">
          Too few rounds to publish: {hidden.map((k) => k.label.toLowerCase()).join(', ')}.
        </p>
      )}
    </>
  )
}

type PayoffBlockProps = { o: OperatorOut; gun: string }

export function PayoffBlock({ o, gun }: PayoffBlockProps) {
  return (
    <Block
      title={`Does the ${gun} pay off?`}
      sub="Share of rounds won; the tick marks the comparison (rounds without it, or the league)"
    >
      <BarList
        items={[
          { key: 'with', label: 'Won with it', rate: o.won_with, ref: o.won_without },
          { key: 'without', label: 'Won without it', rate: o.won_without },
          {
            key: 'duel',
            label: 'Opening duels won',
            rate: o.opening_duels,
            ref: o.league_opening_duels,
          },
          ...(o.pickups_precise
            ? [{ key: 'pick', label: 'Known pickup spot', rate: o.pickups_precise }]
            : []),
        ]}
        refName="comparison"
      />
    </Block>
  )
}

type MapsHeldBlockProps = { o: OperatorOut; gun: string; shownMap?: string }

export function MapsHeldBlock({ o, gun, shownMap }: MapsHeldBlockProps) {
  const navigate = useNavigate()
  const maps = useTop(mapsByHold(o), 10)
  return (
    <Block
      title="Which maps do they hold it on?"
      sub={`Rounds with the ${gun} held, most rounds first; click a map to show it above`}
    >
      <BarList
        hl={shownMap}
        refName="none"
        onPick={(m) =>
          navigate({ to: '.', search: (s) => ({ ...s, map: s.map === m ? undefined : m }) })
        }
        items={maps.rows.map((m) => ({
          key: m.map,
          label: mapTitle(m.map),
          icon: <MapImage map={m.map} width={44} height={20} />,
          rate: m.hold,
        }))}
      />
      {maps.toggle}
    </Block>
  )
}
