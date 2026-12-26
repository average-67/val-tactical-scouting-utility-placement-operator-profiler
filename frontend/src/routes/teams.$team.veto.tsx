import { createFileRoute } from '@tanstack/react-router'
import { useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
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
import { AfterCard, MapsBlock, OrderBlock, VetoVerdict } from '@/components/veto/veto-sections'

export const Route = createFileRoute('/teams/$team/veto')({
  validateSearch: pageSearch(...PAGE_KEYS.veto),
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
        sub="Which maps to expect, and in what order."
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
          window={asked}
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
  window?: string
  flags: Flag[]
}

function Body({
  v,
  p,
  planPending,
  planFailed,
  opponent,
  team,
  gone,
  lost,
  flags,
  window,
}: BodyProps) {
  const ban = top(v.maps, (m) => m.first_bans)
  const who = useTeamList().name(team)
  return (
    <>
      <VetoVerdict
        who={who}
        order={p?.order}
        ban={ban}
        pick={top(
          v.maps.filter((m) => m.map !== ban?.map),
          (m) => m.picks,
        )}
      />
      <div className="mt-(--g) grid gap-(--g)">
        <OrderBlock
          p={p}
          planPending={planPending}
          planFailed={planFailed}
          opponent={opponent}
          team={team}
          maps={v.maps.map((m) => m.map)}
          gone={gone}
        />
        <MapsBlock maps={v.maps} />
      </div>
      <Grid2>
        <OpponentBansBlock flags={flags} />
        <AfterLostMapBlock picks={lost} />
      </Grid2>
      <div className="mt-(--g)">
        <AfterCard rows={v.after.filter((a) => live(a.rate))} />
      </div>
      <div className="mt-(--g)">
        <Replay team={team} window={window} />
      </div>
    </>
  )
}
