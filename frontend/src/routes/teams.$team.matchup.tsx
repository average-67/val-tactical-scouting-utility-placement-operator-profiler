import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useMatchup, WindowKind } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { Grid2 } from '@/components/shared/layout'
import { useTeamList, useTeamOption } from '@/hooks/use-teams'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, useVersus } from '@/components/teams/team-picker'
import { rememberMyTeam } from '@/lib/teams/my-team'
import { useYourTeamOff } from '@/hooks/page-scope'
import { EmptyState } from '@/components/shared/section'
import { windowLabel } from '@/lib/nav/window'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { TeamPair } from '@/components/teams/team-tag'
import { HeadToHead } from '@/components/matchup/head-to-head'
import { CountersCard } from '@/components/matchup/counters-card'
import { edgeMap, habitDiffs, habitKpis, mapPairs } from '@/components/matchup/matchup-data'
import {
  HabitsBlock,
  MapsFavourBlock,
  MatchupKpis,
  MatchupVerdict,
  SideSection,
} from '@/components/matchup/matchup-sections'
import { errorOf, ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch('window', 'vs'),
  component: Matchup,
})

function Matchup() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { off, ready, window } = useYourTeamOff()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window: asked },
    { query: { enabled: !!team && !!opponent } },
  )
  const m = ok(q.data)
  const err = q.data?.status === 422 ? errorOf(q.data) : undefined
  const noMaps = err?.code === 'invalid_opponent' && err.params?.reason === 'no_games_in_window'
  const { missing, title } = useVersus()
  const navigate = useNavigate()
  return (
    <>
      <PageHead
        title={title}
        sub="Head to head sets their habits and maps next to your team's, from the games both teams played in the window."
        scope={scopeOf(q.data)}
        filters={opponent ? ['vs'] : undefined}
        required={['vs']}
        labels={{ vs: 'Your team' }}
        yours
      />
      <TeamPair team={useTeamOption(team)} opponent={useTeamOption(opponent)} />
      {missing && (
        <NotInData what="there is nothing to set side by side here. The match report still works without it." />
      )}
      {!opponent && !missing && ready && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, head to head has nothing to compare, but the match report still works."
        />
      )}
      {opponent && noMaps && window && (
        <NoMaps
          team={team}
          opponent={opponent}
          window={window}
          onWiden={() => navigate({ to: '.', search: (s) => ({ ...s, window: WindowKind.all }) })}
          onClear={() => {
            rememberMyTeam('')
            navigate({ to: '.', search: (s) => ({ ...s, vs: undefined }) })
          }}
        />
      )}
      {opponent && !noMaps && <Status pending={q.isPending} res={q.data} />}
      <HeadToHead team={team} opponent={q.data && !m ? undefined : opponent} window={asked} />
      {m && opponent && <Body m={m} team={team} opponent={opponent} window={window} />}
    </>
  )
}

type NoMapsProps = {
  team: string
  opponent: string
  window: string
  onWiden: () => void
  onClear: () => void
}

function NoMaps({ team, opponent, window, onWiden, onClear }: NoMapsProps) {
  const { name } = useTeamList()
  return (
    <EmptyState
      what={`${name(opponent)} has no maps in ${windowLabel(window)}`}
      why={`Head to head sets both teams' habits side by side, so they do not need to have met. It still needs maps from both teams in the same window, and ${name(team)} is read in ${windowLabel(window)}.`}
      remove={[
        ...(window !== WindowKind.all ? [{ label: 'Widen to All games', run: onWiden }] : []),
        { label: 'Pick another team', run: onClear },
      ]}
    />
  )
}

type BodyProps = {
  m: MatchupOut
  team: string
  opponent: string
  window?: string
}

function Body({ m, team, opponent, window }: BodyProps) {
  const { name } = useTeamList()
  const [them, us] = [name(team), name(opponent)]
  const diffs = habitDiffs(m)
  const pairs = mapPairs(m)
  const hits = m.counters.filter((c) => c.clear_with.length > 0)
  const hitMaps = [...new Set(hits.map((c) => c.map))]
  const sideMaps = pairs.filter((x) => x.o).map((x) => x.map)
  return (
    <>
      <MatchupVerdict diffs={diffs} edge={edgeMap(pairs)} them={them} us={us} />
      <MatchupKpis kpis={habitKpis(m, diffs)} them={them} us={us} />
      <Grid2>
        <HabitsBlock habits={m.habits} them={them} us={us} />
        <MapsFavourBlock m={m} pairs={pairs} them={them} us={us} />
      </Grid2>
      <SideSection
        team={team}
        opponent={opponent}
        window={window}
        sideMaps={sideMaps}
        hitMaps={hitMaps}
        them={them}
        us={us}
      />
      <CountersCard counters={m.counters} hits={hits} hitMaps={hitMaps} them={them} us={us} />
    </>
  )
}
