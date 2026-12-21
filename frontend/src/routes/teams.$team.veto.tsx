import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useCounters, useOverview, useVeto, useVetoPlan } from '@/api/generated'
import type { Flag, NextMap, VetoOut, VetoPlanOut } from '@/api/generated'
import { Grid2 } from '@/components/shared/layout'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { live } from '@/lib/stats/shapes'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { Replay } from '@/components/veto/replay'
import { AfterLostMapBlock, OpponentBansBlock } from '@/components/veto/veto-extra'
import { top } from '@/components/veto/veto-top'
import {
  AfterCard,
  MapsBlock,
  OrderBlock,
  VetoKpis,
  VetoVerdict,
} from '@/components/veto/veto-sections'

export const Route = createFileRoute('/teams/$team/veto')({
  validateSearch: pageSearch('window', 'vs', 'gone'),
  component: Veto,
})

function Veto() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked, gone } = Route.useSearch()
  const goneMaps = splitCsv(gone)
  const veto = useVeto(team, { window: asked })
  const plan = useVetoPlan(
    team,
    { opponent: opponent ?? '', window: asked, gone: goneMaps },
    { query: { enabled: !!team && !!opponent } },
  )
  const flags = ok(useCounters(team, { window: asked }).data)?.flags ?? []
  const overview = ok(useOverview(team, { window: asked }).data)
  const v = ok(veto.data)
  const p = ok(plan.data)
  return (
    <>
      <PageHead
        sub="Which maps they ban and pick, and a veto plan for the next opponent."
        scope={scopeOf(veto.data)}
        filters={[]}
      />
      <Status pending={veto.isPending} res={veto.data} />
      {v && (
        <Body
          v={v}
          p={p}
          planPending={!!opponent && plan.isPending}
          planFailed={!!opponent && !!plan.data && plan.data.status !== 200}
          opponent={opponent}
          team={team}
          gone={goneMaps}
          flags={flags}
          lost={overview?.between_maps.after_lost_map_pick ?? []}
        />
      )}
    </>
  )
}

type BodyProps = {
  v: VetoOut
  p?: VetoPlanOut
  planPending: boolean
  planFailed: boolean
  opponent?: string
  team: string
  gone: string[]
  lost: NextMap[]
  flags: Flag[]
}

function Body({ v, p, planPending, planFailed, opponent, team, gone, lost, flags }: BodyProps) {
  const ban = top(v.maps, (m) => m.first_bans)
  const anyBan = top(v.maps, (m) => m.bans)
  const pick = top(v.maps, (m) => m.picks)
  const decider = top(v.maps, (m) => m.decider)
  return (
    <>
      <VetoVerdict ban={ban} pick={pick} anyBan={anyBan} after={v.after} />
      <VetoKpis ban={ban} anyBan={anyBan} pick={pick} decider={decider} />
      <Grid2>
        <MapsBlock maps={v.maps} />
        <OrderBlock
          p={p}
          planPending={planPending}
          planFailed={planFailed}
          opponent={opponent}
          team={team}
          maps={v.maps.map((m) => m.map)}
          gone={gone}
        />
      </Grid2>
      <Grid2>
        <OpponentBansBlock flags={flags} />
        <AfterLostMapBlock picks={lost} />
        <Replay team={team} />
      </Grid2>
      <AfterCard rows={v.after.filter((a) => live(a.rate))} />
    </>
  )
}
