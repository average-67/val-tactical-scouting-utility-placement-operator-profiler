import { useFlags, Evidence } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Hint } from '@/components/shared/hint'
import type { Flag } from '@/api/generated'
import { useTop } from '@/hooks/use-top'
import { errorOf, ok } from '@/lib/query/api'
import { evidenceWord, flagText } from '@/lib/stats/flags'
import { Skeleton } from '@/components/ui/skeleton'

const Pending = () => <Skeleton role="status" aria-label="Loading" className="mt-4 h-24" />

type FlagsBlockProps = { team: string; window?: string }

export function FlagsBlock({ team, window }: FlagsBlockProps) {
  const q = useFlags(team, { window })
  const d = ok(q.data)
  const err = errorOf(q.data)
  if (q.isPending) return <Pending />
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  if (!d) return null
  return (
    <div className="mt-4">
      <Block
        title="Plan against these first"
        sub="Habits that repeat enough to flag in this window. This is what they did, not a forecast."
      >
        {d.flags.length === 0 ? (
          <p className="text-muted-foreground">No habit repeats enough to flag in this window.</p>
        ) : (
          <FlagList items={d.flags} />
        )}
      </Block>
    </div>
  )
}

type FlagListProps = { items: Flag[] }

function FlagList({ items }: FlagListProps) {
  const sorted = [...items].sort(
    (a, b) => Number(b.evidence === Evidence.repeats) - Number(a.evidence === Evidence.repeats),
  )
  const all = useTop(sorted, 5)
  return (
    <>
      <ol className="divide-y divide-border">
        {all.rows.map((s) => (
          <li
            key={`${s.why}${s.subject}${s.map}${s.side}`}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <span className="min-w-0 font-medium">{flagText(s)}</span>
            <span className="flex flex-wrap items-baseline gap-x-3 text-label text-muted-foreground">
              <RateText rate={s.rate} />
              {s.league && (
                <span>
                  league <RateText rate={s.league} />
                </span>
              )}
              <Hint
                tip={
                  s.evidence === Evidence.repeats
                    ? 'It held in a test on later games.'
                    : 'It has not been tested on later games.'
                }
              >
                <span
                  className={s.evidence === Evidence.repeats ? 'text-foreground' : 'text-faint'}
                >
                  {evidenceWord(s.evidence)}
                </span>
              </Hint>
            </span>
          </li>
        ))}
      </ol>
      {all.toggle}
    </>
  )
}
