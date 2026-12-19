import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useVeto, useVetoPlan } from '@/api/generated'
import type { VetoOut, VetoPlanOut } from '@/api/generated'
import { Grid2 } from '@/components/shared/layout'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { type OffReason, useYourTeamOff } from '@/hooks/page-scope'
import { live } from '@/lib/stats/rate'
import { ok } from '@/lib/query/api'
import { Protect } from '@/components/veto/protect'
import { Replay } from '@/components/veto/replay'
import { top } from '@/components/veto/veto-top'
import {
  AfterCard,
  MapsBlock,
  OrderBlock,
  VetoKpis,
  VetoVerdict,
} from '@/components/veto/veto-sections'

export const Route = createFileRoute('/teams/$team/veto')({
  validateSearch: pageSearch('window', 'vs'),
  component: Veto,
})

function Veto() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { off } = useYourTeamOff()
  const veto = useVeto(team, { window: asked })
  const plan = useVetoPlan(
    team,
    { opponent: opponent ?? '', window: asked },
    { query: { enabled: !!team && !!opponent } },
  )
  const v = ok(veto.data)
  const p = ok(plan.data)
  return (
    <>
      <PageHead
        scope={scopeOf(veto.data)}
        filters={['vs']}
        labels={{ vs: 'Your team' }}
        yours={!!asked}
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
          off={asked ? off : undefined}
          window={asked}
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
  off?: OffReason
  window?: string
}

function Body({ v, p, planPending, planFailed, opponent, team, off, window }: BodyProps) {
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
          off={off}
        />
      </Grid2>
      <Grid2>
        <Protect team={opponent} window={window} />
        <Replay team={team} />
      </Grid2>
      <AfterCard rows={v.after.filter((a) => live(a.rate))} />
    </>
  )
}
