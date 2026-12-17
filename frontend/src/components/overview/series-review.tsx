import { useState } from 'react'
import { useReview } from '@/api/generated'
import type { ReviewEntry, ReviewLine, ReviewOut } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { SeriesPicker } from '@/components/shared/series-picker'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { abilityTitle } from '@/lib/map/layer'
import { errorOf, ok } from '@/lib/query/api'
import { evidenceWord } from '@/lib/stats/flags'
import { byMap, reviewLead, spotsNote } from '@/lib/stats/review'
import { mapTitle, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const SUB =
  "Pick a past series. A known spot is an ability cast in the same 6 m square in 6 or more rounds from 3 or more earlier series, and in a quarter of the side's rounds. It showed up when it was cast there at least once on that map. History, not a forecast."

const loading = <Skeleton role="status" className="h-24" aria-label="Loading" />

const entryNote = (m: ReviewEntry) => spotsNote(m.held)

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
    <div className="mt-4">
      <p className="font-medium">{reviewLead(review.held, review.league, name(review.opponent))}</p>
      <ul data-testid="review-lines" className="mt-2 space-y-3">
        {byMap(review.lines).map(([map, lines]) => (
          <li key={map}>
            <h3 className="flex items-center gap-2 font-medium">
              <MapImage map={map} width={44} height={20} />
              {mapTitle(map)}
            </h3>
            <ul className="divide-y divide-border">
              {lines.map((line, i) => (
                <Line key={`${line.side}${line.ability}${line.cell}${i}`} line={line} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SeriesReview({ team }: { team: string }) {
  const [picked, setPicked] = useState<string>()
  const index = useReview(team)
  const answer = ok(index.data)
  const list = answer && 'matches' in answer ? answer.matches : []
  const series = picked ?? list[0]?.key
  const one = useReview(team, { series }, { query: { enabled: !!series } })
  const review = ok(one.data)
  const err = errorOf(index.data) ?? errorOf(one.data)
  const none = err?.code === 'not_recorded' || (!!answer && list.length === 0)
  return (
    <Block
      className="mt-4"
      title="Did their known spots show up in a past series?"
      sub={review && 'lines' in review ? `${SUB} ${evidenceWord(review.evidence)}.` : SUB}
    >
      {index.isPending && loading}
      {err && !none && <ErrorNotice code={err.code} params={err.params} />}
      {none && <Note>No past series with known spots to check.</Note>}
      {list.length > 0 && (
        <SeriesPicker matches={list} value={series} onPick={setPicked} note={entryNote} />
      )}
      {series && one.isPending && <div className="mt-4">{loading}</div>}
      {review && 'lines' in review && <Lines review={review} />}
    </Block>
  )
}
