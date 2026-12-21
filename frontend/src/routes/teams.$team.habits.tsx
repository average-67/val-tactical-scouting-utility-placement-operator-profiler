import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useHabits, HabitKey } from '@/api/generated'
import type { HabitsOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Block, Grid2 } from '@/components/shared/layout'
import { RoleIcon } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { GamesPopover } from '@/components/shared/games-popover'
import { useHistoryGames } from '@/hooks/use-history-games'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { mapTitle, capitalise } from '@/lib/text/format'
import { usePageMap } from '@/hooks/page-scope'
import { MapImage } from '@/components/shared/map-image'
import { HabitBoard } from '@/components/habits/habit-board'
import { HalfLeadBlock } from '@/components/habits/half-lead'
import { MacroStrip } from '@/components/habits/record-blocks'
import { LABEL } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { ok } from '@/lib/query/api'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/teams/$team/habits')({
  validateSearch: pageSearch('window', 'map', 'side'),
  component: Habits,
})

function Habits() {
  const { team } = Route.useParams()
  const { window, map, side } = Route.useSearch()
  const q = useHabits(team, { window, map, side })
  const h = ok(q.data)
  const navigate = useNavigate()
  const empty = h && h.habits.every((x) => !live(x.rate))
  const needsMap = !!h && !empty && !h.habits.find((x) => x.key === HabitKey.comp)?.comp
  const { played } = usePageMap(undefined, needsMap)
  const pickMap = (m: string) => navigate({ to: '.', search: (x) => ({ ...x, map: m }) })
  return (
    <>
      <PageHead
        sub="What they do round after round: buys, plants, retakes and the comps they run, next to the league."
        scope={scopeOf(q.data)}
        filters={['map', 'side']}
      />
      <Status pending={q.isPending} res={q.data} />
      {empty && (
        <EmptyState
          what={`No habit to show${map ? ` on ${mapTitle(map)}` : ''}`}
          why="Every habit here has no rounds, or too few to publish."
          remove={
            map
              ? [
                  {
                    label: `Remove Map: ${mapTitle(map)}`,
                    run: () => navigate({ to: '.', search: (x) => ({ ...x, map: undefined }) }),
                  },
                ]
              : undefined
          }
        />
      )}
      {h && !empty && (
        <Body h={h} team={team} window={window} maps={[...played.keys()]} onPickMap={pickMap} />
      )}
    </>
  )
}

type MapChoiceProps = { maps: string[]; onPick: (map: string) => void }

function MapChoice({ maps, onPick }: MapChoiceProps) {
  return (
    <div role="group" aria-label="Choose a map">
      <p className="text-muted-foreground">A comp is defined on one map. Choose one:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {maps.map((m) => (
          <Button
            key={m}
            onClick={() => onPick(m)}
            variant="outline"
            className="flex items-center gap-2 px-2 py-1 text-label"
          >
            <MapImage map={m} width={44} height={20} />
            {mapTitle(m)}
          </Button>
        ))}
      </div>
    </div>
  )
}

type BodyProps = {
  h: HabitsOut
  team: string
  window?: string
  maps: string[]
  onPickMap: (map: string) => void
}

function Body({ h, team, window, maps, onPickMap }: BodyProps) {
  const comp = h.habits.find((x) => x.key === HabitKey.comp)
  const rows = h.habits.filter((x) => x.key !== HabitKey.comp)
  const load = useHistoryGames()
  return (
    <>
      <div className="mt-(--g)">
        <HabitBoard rows={rows} />
      </div>
      <Grid2>
        <Block
          title="Which agents do they field here?"
          sub={comp?.comp ? LABEL.comp : 'Their top comp on one map'}
        >
          {comp?.comp ? (
            <>
              <ul className="flex flex-wrap gap-3">
                {comp.comp.map((a) => (
                  <li key={a} className="flex flex-col items-center gap-1">
                    <AgentIcon name={a} size={56} />
                    <span className="flex items-center gap-1 text-label text-muted-foreground">
                      <RoleIcon agent={a} size={14} />
                      {capitalise(a)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-muted-foreground">
                Played in{' '}
                <GamesPopover load={load} title="Maps behind this comp">
                  <Share share={comp.rate} unit="maps" percent />
                </GamesPopover>
              </p>
            </>
          ) : (
            <MapChoice maps={maps} onPick={onPickMap} />
          )}
        </Block>
        <MacroStrip h={h} />
      </Grid2>
      <HalfLeadBlock team={team} window={window} />
    </>
  )
}
