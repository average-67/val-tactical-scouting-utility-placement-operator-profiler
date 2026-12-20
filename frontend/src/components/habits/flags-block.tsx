import { useFlags } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { ErrorNotice } from '@/components/errors/error-notice'
import { HoldsUp } from '@/components/shared/holds-up'
import type { Flag } from '@/api/generated'
import { useTop } from '@/hooks/use-top'
import { errorOf, ok } from '@/lib/query/api'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { flagText, flagUnit } from '@/lib/stats/flags'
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
        sub="Calls that held up on games the rule never saw. Each one shows how it did in the test."
      >
        {d.flags.length === 0 ? (
          <p className="text-muted-foreground">
            No call held up well enough to flag in this window.
          </p>
        ) : (
          <FlagList items={d.flags} />
        )}
      </Block>
    </div>
  )
}

type FlagListProps = { items: Flag[] }

function FlagList({ items }: FlagListProps) {
  const all = useTop(items, 5)
  const { row } = useAccuracyRows()
  return (
    <>
      <ol className="divide-y divide-border">
        {all.rows.map((s) => (
          <li
            key={`${s.kind}${s.subject}${s.side}`}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <span className="min-w-0 font-medium">{flagText(s)}</span>
            <span className="flex flex-wrap items-baseline gap-x-3 text-label text-muted-foreground">
              <Share share={{ count: s.count, total: s.total }} unit={flagUnit(s)} percent />
              {s.league && (
                <span>
                  league <Share share={s.league} unit={flagUnit(s)} percent />
                </span>
              )}
              <HoldsUp row={row(s.kind)} unit={flagUnit(s)} />
            </span>
          </li>
        ))}
      </ol>
      {all.toggle}
    </>
  )
}
