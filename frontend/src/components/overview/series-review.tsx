import { useState } from 'react'
import { useReview } from '@/api/generated'
import type { ReviewLine, ReviewOut } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { MatchRow } from '@/components/history/series-row'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { abilityTitle } from '@/lib/map/layer'
import { errorOf, ok } from '@/lib/query/api'
import { evidenceWord } from '@/lib/stats/flags'
import { live } from '@/lib/stats/rate'
import { byMap, reviewLead, spotsNote } from '@/lib/stats/review'
import { mapTitle, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const SUB =
  "Open a past series. A known spot is an ability cast in the same 6 m square in 6 or more rounds from 3 or more earlier series, and in a quarter of the side's rounds. It showed up when it was cast there at least once on that map. History, not a forecast."

const LIMIT = 5

function Line({ line }: { line: ReviewLine }) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-start gap-3 py-2">
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-2">
          <SideDot side={line.side} />
          <AbilityIcon ability={line.ability} size={20} />
          <span className="truncate">{abilityTitle(line.ability)}</span>
        </span>
        <span className="mt-0.5 block text-label text-muted-foreground">
          {line.callout ?? 'No named place near'}, on {sideWord(line.side)}. Before:{' '}
          <RateText rate={line.history} />. League: <RateText rate={line.league} />
        </span>
      </span>
      <span className={cn('font-medium', !line.held && 'text-muted-foreground')}>
        {line.held ? 'Showed up' : 'Missed'}
      </span>
    </li>
  )
}

function Lines({ review }: { review: ReviewOut }) {
  const { name } = useTeamList()
  return (
    <>
      <p className="font-medium">{reviewLead(review.held, review.league, name(review.opponent))}</p>
      <p className="mt-1 text-label text-muted-foreground">{evidenceWord(review.evidence)}</p>
      <ul data-testid="review-lines" className="mt-2 space-y-3">
        {byMap(review.lines).map(([map, lines]) => (
          <li key={map}>
            <h4 className="flex items-center gap-2 font-medium">
              <MapImage map={map} width={44} height={20} />
              {mapTitle(map)}
            </h4>
            <ul className="divide-y divide-border">
              {lines.map((line, i) => (
                <Line key={`${line.side}${line.ability}${line.cell}${i}`} line={line} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}

function SeriesLines({ team, series }: { team: string; series: string }) {
  const q = useReview(team, { series })
  const review = ok(q.data)
  const err = errorOf(q.data)
  if (q.isPending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  return review && 'lines' in review ? <Lines review={review} /> : null
}

export function SeriesReview({ team }: { team: string }) {
  const [more, setMore] = useState(false)
  const index = useReview(team)
  const answer = ok(index.data)
  const list = answer && 'matches' in answer ? answer.matches : []
  const shown = more ? list : list.slice(0, LIMIT)
  const err = errorOf(index.data)
  const none = err?.code === 'not_recorded' || (!!answer && list.length === 0)
  return (
    <Block className="mt-4" title="Did their known spots show up in a past series?" sub={SUB}>
      {index.isPending && (
        <Skeleton role="status" aria-label="Loading" className="late-in mt-3 h-40" />
      )}
      {err && !none && <ErrorNotice code={err.code} params={err.params} />}
      {none && <Note>No past series with known spots to check.</Note>}
      {list.length > 0 && (
        <ul className="mt-3 overflow-hidden rounded-md">
          {shown.map((m) => (
            <MatchRow
              key={m.key}
              date={m.date}
              team={team}
              opponent={m.opponent}
              middle={
                <span className="font-label font-bold">
                  {live(m.held) ? (
                    <>
                      {m.held.x}/{m.held.n}
                      <span className="max-sm:sr-only"> spots</span>
                    </>
                  ) : (
                    spotsNote(m.held)
                  )}
                </span>
              }
            >
              <SeriesLines team={team} series={m.key} />
            </MatchRow>
          ))}
        </ul>
      )}
      {list.length > LIMIT && (
        <div className="mt-4 flex justify-center">
          <Button
            onClick={() => setMore(!more)}
            variant="secondary"
            className="min-h-11 px-8 text-label font-medium"
          >
            {more ? 'Show fewer' : `Show all matches (${list.length})`}
          </Button>
        </div>
      )}
    </Block>
  )
}
