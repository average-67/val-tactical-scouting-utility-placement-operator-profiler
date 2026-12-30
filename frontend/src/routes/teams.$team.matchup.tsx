import { Bento, Tile } from '@/components/shared/bento'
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
import { DuelsBlock } from '@/components/matchup/duels'
import { HistoryList } from '@/components/history/history-list'
import { useMapEdges, WinChance } from '@/components/matchup/win-chance'
import { isNoMaps, mapPairs, poolPairs } from '@/components/matchup/matchup-data'
import { HabitsBlock, MapsFavourBlock, UtilityMaps } from '@/components/matchup/matchup-sections'
import { NotesHeldBlock } from '@/components/veto/veto-extra'
import { OrderBlock } from '@/components/veto/veto-sections'
import { useVetoPlay, type VetoPlay } from '@/hooks/use-veto-play'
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
  const play = useVetoPlay(team, opponent, asked)
  const m = ok(q.data)
  const noMaps = isNoMaps(q.data)
  const { missing, title } = useVersus()
  const navigate = useNavigate()
  return (
    <>
      <PageHead
        title={title}
        sub="Both teams side by side: who is better at what, and which maps to expect."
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
      {opponent && !noMaps && <Status pending={q.isPending || play.pending} res={q.data} />}
      {opponent && opponent !== team && !(q.data && !m) && (
        <Body
          m={play.pending ? undefined : m}
          play={play}
          team={team}
          opponent={opponent}
          window={window}
          asked={asked}
        />
      )}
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
        { label: 'Choose another team', run: onClear },
      ]}
    />
  )
}

type BodyProps = {
  m?: MatchupOut
  play: VetoPlay
  team: string
  opponent: string
  window?: string
  asked?: string
}

function Body({ m, play, team, opponent, window, asked }: BodyProps) {
  const { name } = useTeamList()
  const [them, us] = [name(team), name(opponent)]
  const chosen = usePageSearch().map
  const pairs = m ? mapPairs(m) : []
  const [mine, theirs] = [useDetail(team), useDetail(opponent)]
  const edges = useMapEdges({ pairs, team, opponent })
  return (
    <Bento page="matchup" className={cn(!m && 'hidden')}>
      {m?.win && (
        <Tile id="answer" span={edges.length ? 8 : 12} tall narrow="row">
          <WinChance w={m.win} team={team} opponent={opponent} window={asked} map={pairs[0]?.map} />
        </Tile>
      )}
      {m?.win &&
        edges.map((tile) => (
          <Tile key={tile.key} id={`edge-${tile.key}`} span={4} tall={edges.length === 1}>
            {tile}
          </Tile>
        ))}
      {m && (
        <Tile id="room" span={8}>
          <div id="veto" className="grid scroll-mt-20 lg:scroll-mt-6">
            <OrderBlock team={team} opponent={opponent} play={play} />
          </div>
        </Tile>
      )}
      {m && (
        <Tile id="maps" span={4} narrow="row">
          <MapsFavourBlock
            pairs={poolPairs(m, play.pool)}
            series={play.series}
            them={them}
            us={us}
          />
        </Tile>
      )}
      {m && (
        <Tile id="notes" span={12}>
          <NotesHeldBlock maps={play.notes} />
        </Tile>
      )}
      {m && mine && theirs && (
        <Tile id="habits" span={12}>
          <HabitsBlock habits={m.habits} them={them} us={us} />
        </Tile>
      )}
      <Tile id="duels" span={12}>
        <DuelsBlock team={team} opponent={opponent} window={asked} />
      </Tile>
      <Tile id="usage" span={12}>
        <UsageBlock team={team} opponent={opponent} window={window} />
      </Tile>
      {m && (mine || theirs) && (
        <Tile id="utility" span={12}>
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
        </Tile>
      )}
      <Tile id="meetings" span={12}>
        <HistoryList
          team={team}
          opponent={opponent}
          window={asked}
          title="Past meetings"
          filters={false}
        />
      </Tile>
    </Bento>
  )
}
