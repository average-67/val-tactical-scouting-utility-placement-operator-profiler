import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useMapsOperator, useOperator, Weapon } from '@/api/generated'
import type { OperatorOut } from '@/api/generated'
import { LAYERED, MIN_HELD, WEAPONS } from '@/lib/game/weapons'
import { PageHead, Status } from '@/components/page-head/page-head'
import type { FilterKey } from '@/components/filters/page-filters'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, mapTitle, splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'
import { timingLine } from '@/components/operator/operator-data'
import { AgentSelectBlock, TiersBlock } from '@/components/operator/operator-extras'
import { GunMapBlock } from '@/components/operator/gun-map'
import { GunBoard } from '@/components/operator/gun-board'
import { TheirGuns } from '@/components/operator/their-guns'
import { Grid2, Verdict } from '@/components/shared/layout'
import { Button } from '@/components/ui/button'
import {
  HolderBlock,
  MapsHeldBlock,
  OperatorVerdict,
} from '@/components/operator/operator-sections'

export const Route = createFileRoute('/teams/$team/operator')({
  validateSearch: pageSearch('window', 'map', 'side', 'against', 'weapon', 'agent', 'player'),
  component: Operator,
})

function Operator() {
  const { team } = Route.useParams()
  const { window, map, side, against, agent, player, weapon = Weapon.operator } = Route.useSearch()
  const holds = LAYERED.includes(weapon)
  const onePlayer = holds ? splitCsv(player)[0] : undefined
  const holders: FilterKey[] = holds ? ['holderAgent', 'holderPlayer'] : []
  const q = useOperator(team, {
    window,
    map,
    weapon,
    opponent: against,
    agent: holds && !onePlayer ? splitCsv(agent)[0] : undefined,
    player: onePlayer,
  })
  const o = ok(q.data)
  const drawn = map ?? mapWithMost(o?.by_map, (m) => m.hold.count)
  const gun = capitalise(weapon)
  const spec = ok(
    useMapsOperator(
      team,
      { map: map ?? '', window, weapon, opponent: against },
      { query: { enabled: !!team && !!map } },
    ).data,
  )
  const thin = !!o && o.hold.attacker.count + o.hold.defender.count < MIN_HELD
  return (
    <>
      <PageHead
        sub="Pick a gun to see who holds it, where they aim and where it kills."
        defaultWindow="all"
        artMap={drawn}
        map={map}
        artWait={!drawn && q.isPending}
        scope={scopeOf(q.data)}
        filters={map ? ['against', ...holders] : ['weapon', 'against', 'side', ...holders]}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && thin && <Rare o={o} gun={gun} weapon={weapon} map={map} />}
      {o && !thin && (
        <OperatorVerdict
          o={o}
          gun={gun}
          agent={agent}
          player={splitCsv(player)[0]}
          lead={map && spec && !agent && !player ? timingLine(spec, o.main_holder, gun) : undefined}
        />
      )}
      <div className="mt-(--g) grid gap-(--g)">
        {map && (o || q.isPending) && (
          <div data-attn="operator-map" className="min-w-0">
            <GunMapBlock
              key={`${map}${window}${against}`}
              team={team}
              map={map}
              window={window}
              against={against}
              side={side}
              weapon={weapon}
              thin={thin}
            />
          </div>
        )}
        {o && !map && <MapsHeldBlock o={o} gun={gun} />}
        {o && !thin && <HolderBlock o={o} gun={gun} weapon={weapon} side={side} />}
      </div>
      {o && (
        <Grid2>
          {!thin && <AgentSelectBlock o={o} gun={gun} weapon={weapon} />}
          <TiersBlock o={o} />
        </Grid2>
      )}
      <div className="mt-(--g) grid gap-(--g)">
        <GunBoard team={team} window={window} map={map} />
        <TheirGuns team={team} window={window} map={map} />
      </div>
    </>
  )
}

type RareProps = { o: OperatorOut; gun: string; weapon: Weapon; map?: string }

function Rare({ o, gun, weapon, map }: RareProps) {
  const navigate = useNavigate()
  const best = (o.weapons ?? [])
    .filter((w) => w.weapon !== weapon && WEAPONS.includes(w.weapon) && w.held.count >= MIN_HELD)
    .sort((a, b) => b.held.count - a.held.count)[0]
  return (
    <Verdict
      line={{
        lead: `The ${gun} is rare here.`,
        rest: `Held in ${o.hold.attacker.count + o.hold.defender.count} of ${o.hold.attacker.total + o.hold.defender.total} rounds${map ? ` on ${mapTitle(map)}` : ''}, too few to say who holds it and where.`,
      }}
      empty=""
    >
      {best && (
        <Button
          variant="outline"
          className="px-3 py-1.5 text-foreground"
          onClick={() =>
            navigate({
              to: '.',
              search: (s) => ({
                ...s,
                weapon: best.weapon === Weapon.operator ? undefined : best.weapon,
              }),
            })
          }
        >
          Show the {capitalise(best.weapon)}, {best.held.count} rounds
        </Button>
      )}
    </Verdict>
  )
}
