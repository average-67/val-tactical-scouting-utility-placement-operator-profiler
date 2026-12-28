import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { useMapsOperator } from '@/api/generated'
import type { OperatorOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, mapTitle, splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { gunLine } from '@/components/operator/fights-data'
import { timingLine } from '@/components/operator/operator-data'
import { AgentSelectBlock, TiersBlock } from '@/components/operator/operator-extras'
import { GunMapBlock, GunPickBlock } from '@/components/operator/gun-map'
import { GunBoard } from '@/components/operator/gun-board'
import { GunBuys } from '@/components/operator/gun-buys'
import { ALL, layeredGun, useGun } from '@/components/operator/use-gun-map'
import { Grid2, Verdict } from '@/components/shared/layout'
import { HolderBlock, OperatorVerdict } from '@/components/operator/operator-sections'

export const Route = createFileRoute('/teams/$team/operator')({
  validateSearch: pageSearch(...PAGE_KEYS.operator),
  component: Operator,
})

function Operator() {
  const { team } = Route.useParams()
  const { window, map, side, against, agent, player } = Route.useSearch()
  const g = useGun(team)
  const { q, held, thin, o } = g
  const [who] = splitCsv(player)
  const gun = capitalise(g.gun)
  const layered = layeredGun(g.gun)
  const boardGun = held || map ? undefined : g.gun
  const spec = ok(
    useMapsOperator(
      team,
      { map: map ?? '', window, weapon: layered, opponent: against },
      { query: { enabled: !!team && !!map && !!layered } },
    ).data,
  )
  return (
    <>
      <PageHead
        sub="Pick a gun to see who holds it, where they aim and where it kills."
        map={map}
        scope={scopeOf(q.data)}
        detail
        filters={
          boardGun
            ? ['map', 'onePlayer']
            : ['map', 'against', ...(layered ? (['holder'] as const) : []), 'side']
        }
      />
      <Status pending={q.isPending && !map} res={q.data} />
      {map && !held && g.fights && (
        <Verdict
          line={gunLine(g.kills, g.gun === ALL ? undefined : g.gun, map, g.fights.ranges)}
          empty="No gun kills on this map in this window."
        />
      )}
      {o && held && thin && <Rare o={o} gun={gun} map={map} />}
      {o && held && !thin && (
        <OperatorVerdict
          o={o}
          gun={gun}
          agent={agent}
          player={who}
          lead={map && spec && !agent && !player ? timingLine(spec, o.main_holder, gun) : undefined}
        />
      )}
      {(o || map) && (
        <div className="mt-(--g) grid gap-(--g)">
          {map && (o || q.isPending) && (
            <div data-attn="operator-map" className="min-w-0">
              <GunMapBlock
                g={g}
                team={team}
                map={map}
                window={window}
                against={against}
                side={side}
              />
            </div>
          )}
          {o && !map && <GunPickBlock g={g} />}
          {o && held && !thin && <HolderBlock o={o} gun={gun} weapon={held} side={side} />}
        </div>
      )}
      {o && !boardGun && (
        <Grid2>
          {held && !thin && <AgentSelectBlock o={o} gun={gun} />}
          <TiersBlock o={o} />
        </Grid2>
      )}
      {o && (
        <div className="mt-(--g) grid gap-(--g)">
          <GunBoard
            key={`${who}${boardGun}`}
            team={team}
            window={window}
            map={map}
            player={who}
            gun={boardGun}
          />
          <GunBuys team={team} window={window} map={map} />
        </div>
      )}
    </>
  )
}

const Rare = ({ o, gun, map }: { o: OperatorOut; gun: string; map?: string }) => (
  <Verdict
    line={{
      lead: `The ${gun} is rare here.`,
      rest: `Held in ${o.hold.attacker.count + o.hold.defender.count} of ${o.hold.attacker.total + o.hold.defender.total} rounds${map ? ` on ${mapTitle(map)}` : ''}, too few to say who holds it and where.`,
    }}
    empty=""
  />
)
