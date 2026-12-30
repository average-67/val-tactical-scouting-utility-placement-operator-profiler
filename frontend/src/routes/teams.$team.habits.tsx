import { Bento, Tile } from '@/components/shared/bento'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { useHabits, useOverview, HabitKey } from '@/api/generated'
import type { HabitsOut } from '@/api/generated'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { mapTitle } from '@/lib/text/format'
import { CompBlock } from '@/components/habits/comp-block'
import { SpikeBlock } from '@/components/habits/spike'
import { HabitBoard, useHabitTiles } from '@/components/habits/habit-board'
import { habitId } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'

export const Route = createFileRoute('/teams/$team/habits')({
  validateSearch: pageSearch(...PAGE_KEYS.habits),
  component: Habits,
})

function Habits() {
  const { team } = Route.useParams()
  const { window, map, side, chosen } = Route.useSearch()
  const q = useHabits(team, { window, map, side })
  const h = ok(q.data)
  const navigate = useNavigate()
  const empty = h && h.habits.every((x) => !live(x.rate))
  return (
    <>
      <PageHead
        sub="What they repeat, and where they differ from other teams."
        scope={scopeOf(q.data)}
        filters={['map', 'side']}
        detail
        map={map}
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
      {h && !empty && <Body h={h} team={team} window={window} map={map} chosen={chosen} />}
    </>
  )
}

type BodyProps = { h: HabitsOut; team: string; window?: string; map?: string; chosen?: string }

function Body({ h, team, window, map, chosen }: BodyProps) {
  const comp = h.habits.find((x) => x.key === HabitKey.comp)
  const rows = h.habits.filter((x) => x.key !== HabitKey.comp && x.key !== HabitKey.light_buy)
  const overview = ok(useOverview(team, { window }).data)
  const lead = overview?.between_maps.half_lead_held
  const most = mapWithMost(overview?.maps, (m) => m.maps.total)
  const { said, tiles } = useHabitTiles(rows, map ?? most, chosen)
  return (
    <Bento page="habits">
      {tiles.map((tile, i) => (
        <Tile
          key={tile.key}
          id={i ? `next-${i}` : 'answer'}
          span={i ? 4 : tiles.length > 1 ? 8 : 12}
          tall={!i || tiles.length === 2}
          narrow={i ? undefined : 'row'}
        >
          {tile}
        </Tile>
      ))}
      <Tile id="board" span={12}>
        <HabitBoard
          rows={rows.filter((x) => !said.includes(habitId(x)))}
          // the ones that stand out are the tiles on top
          chosen={chosen && said.includes(chosen) ? undefined : chosen}
          extra={[
            ...(h.macro
              ? [
                  {
                    label: 'First kill in the first 20 s',
                    help: 'Attack rounds whose first kill came in the first 20 s after the buy phase, out of attack rounds with a kill',
                    share: h.macro.first_kill_before_20,
                    unit: 'rounds',
                    tone: 'green' as const,
                  },
                  {
                    label: 'Plant in the first 40 s',
                    help: 'Attack rounds with the spike down in the first 40 s after the buy phase',
                    share: h.macro.plant_before_40,
                    unit: 'rounds',
                    tone: 'orange' as const,
                  },
                ]
              : []),
            ...(lead && lead.total > 0 && !map
              ? [
                  {
                    label: 'Maps won after leading at half time',
                    help: 'Maps won, out of the maps where they led after 12 rounds',
                    share: lead,
                    unit: 'maps',
                    tone: 'gold' as const,
                  },
                ]
              : []),
          ]}
        />
      </Tile>
      <Tile id="spike" span={12}>
        <SpikeBlock team={team} window={window} map={map} />
      </Tile>
      {comp?.comp && (
        <Tile id="five" span={12}>
          <CompBlock agents={comp.comp} rate={comp.rate} map={map ?? ''} />
        </Tile>
      )}
    </Bento>
  )
}
