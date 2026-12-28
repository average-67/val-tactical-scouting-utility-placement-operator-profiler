import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useHistory, useOverview } from '@/api/generated'
import { HeadWinter } from '@/components/app/winter/scenes'
import { Panel } from '@/components/dash/panel'
import { Form } from '@/components/dash/form'
import { LastMatches } from '@/components/dash/last-matches'
import { MapVeto, Maps, Openings, Overview, Players, TopRifle } from '@/components/dash/widgets'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { SeriesDetail } from '@/components/history/series-row'
import { Heading } from '@/components/page-head/heading'
import { Status } from '@/components/page-head/page-head'
import { Answer } from '@/components/start/answer'
import { Answers } from '@/components/start/answers'
import { GapList } from '@/components/start/start-blocks'
import { DateText } from '@/components/shared/date-text'
import { TeamBadge } from '@/components/teams/team-badge'
import { buttonVariants } from '@/components/ui/button'
import { useStart } from '@/hooks/use-start'
import { useDetail, useScouting, useTeamList } from '@/hooks/use-teams'
import { chooseTarget } from '@/lib/nav/nav'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const { team, window, side } = useStart()
  const { map } = Route.useSearch()
  const ovq = useOverview(team, { window })
  const matches = ok(useHistory(team, { window }).data)?.matches ?? []
  const [open, setOpen] = useState<string>()
  const { team: own } = useScouting()
  const teams = useTeamList()
  const name = teams.name(team)
  const o = ok(ovq.data)
  const detail = useDetail(team)
  const series = matches.find((s) => s.key === open)
  return (
    <>
      <header data-page-head className="flex flex-wrap items-center gap-4">
        <TeamBadge slug={team} tag={own?.tag ?? team.slice(0, 3)} className="size-14" />
        <div className="min-w-0 max-sm:flex-1">
          <h1 className="text-[length:calc(35px*var(--fs,1))] leading-none font-bold break-words">
            <Heading key={name} text={`Scouting ${name}`} />
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            What to plan for, how often they win, and who wins it for them.
          </p>
        </div>
        <Form
          matches={matches}
          onOpen={setOpen}
          className="ml-auto max-lg:order-last max-lg:ml-0"
        />
        <Link
          {...chooseTarget()}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'touch' }),
            'max-lg:ml-auto max-sm:hidden',
          )}
        >
          Scout another team
        </Link>
      </header>
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} />
      {ovq.data && !o ? (
        <Status pending={false} res={ovq.data} />
      ) : (
        <>
          <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
            <Answer team={team} window={window} />
            {matches.length > 0 && (
              <div className="relative md:col-span-2 xl:col-span-3 xl:col-start-10 xl:row-span-2 xl:row-start-1">
                <LastMatches matches={matches} open={open} onOpen={setOpen} className="h-full" />
                <HeadWinter />
              </div>
            )}
            {o && (
              <Overview
                o={o}
                team={team}
                window={window}
                cut={!!(map || side)}
                className="md:col-span-2 xl:col-span-6"
              />
            )}
            {detail && (
              <TopRifle
                team={team}
                window={window}
                map={map}
                className="md:col-span-2 xl:col-span-3"
              />
            )}
            {series && (
              <Panel
                title={`Against ${teams.name(series.opponent)}`}
                aside={<DateText date={series.date} />}
                className="md:col-span-2 xl:col-span-12"
              >
                <SeriesDetail s={series} team={team} />
              </Panel>
            )}
            {detail && (
              <Players
                team={team}
                window={window}
                map={map}
                className="md:col-span-2 xl:col-span-7"
              />
            )}
            {o && <Maps maps={o.maps} team={team} className="md:col-span-2 xl:col-span-5" />}
            <MapVeto team={team} window={window} className="md:col-span-2 xl:col-span-7" />
            {detail && (
              <Openings
                team={team}
                window={window}
                map={map}
                className="md:col-span-2 xl:col-span-5"
              />
            )}
          </div>
          {detail && (
            <GapList>
              <FlagsBlock team={team} window={window} bothSides={!!side} />
              <Answers window={window} />
            </GapList>
          )}
        </>
      )}
    </>
  )
}
