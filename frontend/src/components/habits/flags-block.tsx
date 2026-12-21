import { useFlags } from '@/api/generated'
import { AccuracyKind } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { ErrorNotice } from '@/components/errors/error-notice'
import { HoldsUp } from '@/components/shared/holds-up'
import type { Flag } from '@/api/generated'
import { useTop } from '@/hooks/use-top'
import { errorOf, ok } from '@/lib/query/api'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { flagText, flagUnit } from '@/lib/stats/flags'
import { SubjectIcon } from '@/components/habits/subject-icon'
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

const flagSubject = (f: Flag) => {
  if (f.kind === AccuracyKind.operator_hold) return { kind: 'weapon', name: 'operator' } as const
  if (!f.subject) return undefined
  if (f.kind === AccuracyKind.operator_agent) return { kind: 'agent', name: f.subject } as const
  return { kind: 'map', name: f.subject } as const
}

type FlagListProps = { items: Flag[] }

// one grid for every row: the call, how often it happened, the league, and the test under it
const ROW = 'grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_13rem_13rem]'

function FlagList({ items }: FlagListProps) {
  const all = useTop(items, 5)
  const { row } = useAccuracyRows()
  return (
    <>
      <ol className="divide-y divide-border">
        {all.rows.map((s) => (
          <li
            key={`${s.kind}${s.subject}${s.side}`}
            className={`${ROW} py-2.5 first:pt-0 last:pb-0`}
          >
            <span className="flex min-w-0 items-center gap-2 font-medium">
              <SubjectIcon subject={flagSubject(s)} />
              {flagText(s)}
            </span>
            <span className="text-muted-foreground sm:text-foreground">
              <span className="text-label text-faint">They: </span>
              <Share share={{ count: s.count, total: s.total }} unit={flagUnit(s)} percent />
            </span>
            <span className="text-muted-foreground">
              <span className="text-label text-faint">League: </span>
              {s.league ? (
                <Share share={s.league} unit={flagUnit(s)} percent />
              ) : (
                <span className="text-faint">no league figure</span>
              )}
            </span>
            <HoldsUp
              row={row(s.kind)}
              unit={flagUnit(s)}
              className="sm:col-span-3 sm:col-start-1 sm:pl-6"
            />
          </li>
        ))}
      </ol>
      {all.toggle}
    </>
  )
}
