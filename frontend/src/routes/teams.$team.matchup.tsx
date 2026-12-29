import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { useMatchup } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import type { MatchupOut } from '@/api/generated'
import { useDetail, usePageSearch, useTeamList } from '@/hooks/use-teams'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, useVersus } from '@/components/teams/team-picker'
import { rememberMyTeam } from '@/lib/nav/carry'
import { useOpponentMaps } from '@/hooks/page-scope'
import { EmptyState } from '@/components/shared/section'
import { windowLabel } from '@/lib/nav/window'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { HeadToHead } from '@/components/matchup/head-to-head'
import { WinChance } from '@/components/matchup/win-chance'
import { isNoMaps, mapPairs } from '@/components/matchup/matchup-data'
import { HabitsBlock, MapsFavourBlock, UtilityMaps } from '@/components/matchup/matchup-sections'
import { UsageBlock } from '@/components/utility/usage'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch(...PAGE_KEYS.matchup),
  component: Matchup,
})

function Matchup() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { ready, window } = useOpponentMaps()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window: asked },
    { query: { enabled: !!team && !!opponent } },
  )
  const m = ok(q.data)
  const noMaps = isNoMaps(q.data)
  const { missing, title } = useVersus()
  const navigate = useNavigate()
  return (
    <>
      <PageHead
        title={title}
        sub="Both teams side by side: who is better at what."
        scope={scopeOf(q.data)}
        filters={opponent ? [] : undefined}
      />
      {missing && (
        <NotInData what="there is nothing to set side by side here. The match report still works without it." />
      )}
      {!opponent && !missing && ready && (
        <NeedOpponent missing="If the opponent is not in the list, head to head has nothing to compare, but the match report still works." />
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
      {m?.win && opponent && <WinChance w={m.win} team={team} opponent={opponent} />}
      {m && opponent && <Body m={m} team={team} opponent={opponent} window={window} />}
      <HeadToHead team={team} opponent={q.data && !m ? undefined : opponent} window={asked} />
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
  const chosen = usePageSearch().map
  const pairs = mapPairs(m)
  const [mine, theirs] = [useDetail(team), useDetail(opponent)]
  return (
    <div className="mt-(--g) grid gap-(--g)">
      <div className={cn('grid gap-(--g)', mine && theirs && 'xl:grid-cols-2')}>
        <MapsFavourBlock team={team} opponent={opponent} m={m} pairs={pairs} them={them} us={us} />
        {mine && theirs && <HabitsBlock habits={m.habits} them={them} us={us} />}
      </div>
      <UsageBlock team={team} opponent={opponent} window={window} />
      {(mine || theirs) && (
        <UtilityMaps
          team={team}
          opponent={opponent}
          window={window}
          counters={m.counters}
          chosen={chosen}
          sideMaps={pairs.filter((x) => x.o).map((x) => x.map)}
          them={them}
          us={us}
        />
      )}
    </div>
  )
}
