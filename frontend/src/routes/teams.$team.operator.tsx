import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOperator, Weapon } from '@/api/generated'
import type { OperatorOut, Side } from '@/api/generated'
import { MIN_HELD } from '@/lib/game/weapons'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { NoWeapon } from '@/components/operator/operator-no-weapon'
import { holderAgentOf, mapsByHold, operatorKpis } from '@/components/operator/operator-data'
import {
  AgentSelectBlock,
  ByPlayerBlock,
  ChangesHandsBlock,
  GunBuysBlock,
  TiersBlock,
  WindowsBlock,
} from '@/components/operator/operator-extras'
import { Timing } from '@/components/operator/operator-timing'
import { Angles } from '@/components/operator/operator-angles'
import {
  HolderBlock,
  KpiTiles,
  MapsHeldBlock,
  OperatorVerdict,
  PayoffBlock,
} from '@/components/operator/operator-sections'

export const Route = createFileRoute('/teams/$team/operator')({
  validateSearch: pageSearch('window', 'map', 'side', 'against', 'weapon', 'agent', 'player'),
  component: Operator,
})

function Operator() {
  const { team } = Route.useParams()
  const { window, map, side, against, agent, player, weapon = Weapon.operator } = Route.useSearch()
  const q = useOperator(team, {
    window,
    map,
    weapon,
    opponent: against,
    agent,
    player: splitCsv(player)[0],
  })
  const o = ok(q.data)
  const drawn = map ?? [...(o?.by_map ?? [])].sort((a, b) => b.hold.count - a.hold.count)[0]?.map
  return (
    <>
      <PageHead
        defaultWindow="all"
        artMap={drawn}
        map={map}
        artWait={!drawn && q.isPending}
        scope={scopeOf(q.data)}
        filters={['weapon', 'against', 'map', 'side', 'agent', 'player']}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && o.hold.attacker.count + o.hold.defender.count < MIN_HELD && (
        <NoWeapon
          o={o}
          team={team}
          window={window}
          map={map}
          weapon={weapon}
          against={against}
          agent={agent}
        />
      )}
      {o && o.hold.attacker.count + o.hold.defender.count >= MIN_HELD && (
        <Body
          o={o}
          team={team}
          window={window}
          map={map}
          side={side}
          weapon={weapon}
          against={against}
        />
      )}
    </>
  )
}

type BodyProps = {
  o: OperatorOut
  team: string
  window?: string
  map?: string
  side?: Side
  weapon: Weapon
  against?: string
}

function Body({ o, team, window, map, side, weapon, against }: BodyProps) {
  const gun = capitalise(weapon)
  const holderAgent = holderAgentOf(o)
  const shownMap = map ?? mapsByHold(o)[0]?.map
  const kpis = operatorKpis(o, gun)
  return (
    <>
      <OperatorVerdict o={o} gun={gun} weapon={weapon} holderAgent={holderAgent} />
      <div className="mt-(--g) grid items-start gap-(--g) xl:grid-cols-12 xl:*:first:col-span-7 xl:*:last:col-span-5">
        <div data-attn="operator-map" className="min-w-0">
          <Timing
            team={team}
            window={window}
            map={shownMap}
            side={side}
            weapon={weapon}
            against={against}
            mode="map"
            chosen={!!map}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <HolderBlock o={o} gun={gun} weapon={weapon} side={side} holderAgent={holderAgent} />
          <div data-attn="operator-timing" className="min-w-0 flex-1 [&>section]:h-full">
            <Timing
              team={team}
              window={window}
              map={shownMap}
              side={side}
              weapon={weapon}
              against={against}
              mode="timing"
            />
          </div>
        </div>
      </div>
      <div className="mt-(--g)">
        <Angles
          team={team}
          window={window}
          map={shownMap}
          side={side}
          weapon={weapon}
          against={against}
        />
      </div>
      <KpiTiles kpis={kpis} />
      <div className="mt-(--g) grid items-stretch gap-(--g) xl:grid-cols-2">
        <PayoffBlock o={o} gun={gun} />
        <MapsHeldBlock o={o} gun={gun} shownMap={shownMap} />
      </div>
      <div className="mt-(--g)">
        <ByPlayerBlock o={o} gun={gun} />
      </div>
      <div className="mt-(--g) grid items-stretch gap-(--g) xl:grid-cols-2">
        <AgentSelectBlock o={o} gun={gun} />
        <TiersBlock o={o} />
        <GunBuysBlock o={o} gun={gun} />
        <ChangesHandsBlock o={o} gun={gun} />
      </div>
      <WindowsBlock team={team} window={window} map={shownMap} weapon={weapon} against={against} />
    </>
  )
}
