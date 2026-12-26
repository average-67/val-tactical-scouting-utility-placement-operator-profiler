import { useReview } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Share } from '@/components/shared/share'
import { Skeleton } from '@/components/ui/skeleton'
import { errorOf, ok } from '@/lib/query/api'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

type ReviewLinesProps = { team: string; series: string }

export function ReviewLines({ team, series }: ReviewLinesProps) {
  const q = useReview(team, series)
  const r = ok(q.data)
  const err = errorOf(q.data)
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  if (!r || q.isPlaceholderData) return <Skeleton className="mt-3 h-16 w-full" />
  return (
    <div className="mt-3">
      <h4 className="text-label font-semibold">
        Sheet lines before this series:{' '}
        <Share share={r.held} unit="lines" className="font-normal" /> held
        <span className="font-normal text-muted-foreground">
          , the league <Share share={r.league} unit="lines" />
        </span>
      </h4>
      <ul className="mt-1 divide-y divide-border text-label">
        {r.lines.map((l) => (
          <li
            key={`${l.map}${l.side}${l.cell}${l.ability}`}
            className="flex flex-wrap justify-between gap-x-3 py-1"
          >
            <span>
              {mapTitle(l.map)}, {sideWord(l.side)}: {capitalise(l.ability)}
              {l.callout ? ` at ${l.callout}` : ''}
            </span>
            <span className="text-muted-foreground">
              {l.held ? 'cast there' : 'not cast there'}, before:{' '}
              <Share share={l.history} unit="rounds" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
