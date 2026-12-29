import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useHistory, useOverview } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { MapVeto, Maps, Openings, Players, Rounds, TopRifle } from '@/components/dash/widgets'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { SeriesDetail } from '@/components/history/series-row'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Answer, useWaits } from '@/components/start/answer'
import { PictureTile } from '@/components/shared/hero'
import { Bento, Tile } from '@/components/shared/bento'
import { DateText } from '@/components/shared/date-text'
import { Block } from '@/components/shared/layout'
import { useStart } from '@/hooks/use-start'
import { useDetail, useTeamList } from '@/hooks/use-teams'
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
  const hq = useHistory(team, { window })
  const matches = ok(hq.data)?.matches ?? []
  const [open, setOpen] = useState<string>()
  const teams = useTeamList()
  const o = ok(ovq.data)
  const waits = useWaits(team, window)
  const detail = useDetail(team)
  const series = matches.find((s) => s.key === open)
  const loading = !waits || hq.isPending || !o
  const [first, second] = (waits ?? []).map((w, i) => (
    <Tile key={i} id={`waits-${i + 1}`} span={3} tall={waits?.length === 1}>
      <PictureTile {...w} />
    </Tile>
  ))
  return (
    <>
      <PageHead
        sub="Start here: what to plan for, where they set up, which maps they win."
        map={map}
        title={`Scouting ${teams.name(team)}`}
        scope={scopeOf(ovq.data)}
      />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} />
      {ovq.data && !o ? (
        <Status pending={false} res={ovq.data} />
      ) : (
        <>
          <Status pending={loading} />
          {/* drawn out of sight until its first rows are known, so that nothing jumps */}
          <Bento page="start" className={cn(loading && 'hidden')}>
            <Tile id="answer" span={waits?.length === 0 ? 9 : 6} tall narrow="row">
              <Answer team={team} window={window} />
            </Tile>
            {first}
            {matches.length > 0 && (
              <Tile id="matches" span={3} tall>
                <LastMatches mark="clock" matches={matches} open={open} onOpen={setOpen} />
              </Tile>
            )}
            {second}
            {o && (
              <Tile id="rounds" span={7}>
                <Rounds o={o} team={team} window={window} cut={!!(map || side)} />
              </Tile>
            )}
            {detail && (
              <Tile id="rifle" span={5}>
                <TopRifle team={team} window={window} map={map} />
              </Tile>
            )}
            {series && (
              <Tile id="series" span={12}>
                <Block
                  mark="crosshair"
                  title={`Against ${teams.name(series.opponent)}`}
                  aside={
                    <span className="xn">
                      <DateText date={series.date} />
                    </span>
                  }
                >
                  <SeriesDetail s={series} team={team} />
                </Block>
              </Tile>
            )}
            {detail && (
              <Tile id="differ" span={12}>
                <FlagsBlock team={team} window={window} bothSides={!!side} />
              </Tile>
            )}
            {detail && (
              <Tile id="fights" span={7}>
                <Players team={team} window={window} map={map} />
              </Tile>
            )}
            {o && (
              <Tile id="maps" span={5}>
                <Maps maps={o.maps} team={team} />
              </Tile>
            )}
            <Tile id="veto" span={detail ? 7 : 12}>
              <MapVeto team={team} window={window} />
            </Tile>
            {detail && (
              <Tile id="openings" span={5}>
                <Openings team={team} window={window} map={map} />
              </Tile>
            )}
          </Bento>
        </>
      )}
    </>
  )
}
