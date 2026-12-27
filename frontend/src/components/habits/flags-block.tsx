import { AccuracyKind, AccuracyResult, useFlags, useHabits } from '@/api/generated'
import type { Flag, Share as ShareValue } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { SubjectIcon } from '@/components/habits/subject-icon'
import { BarList } from '@/components/shared/bars'
import { HoldsUp, type TestedCall } from '@/components/shared/holds-up'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTop } from '@/hooks/use-top'
import { errorOf, ok } from '@/lib/query/api'
import { flagText, flagUnit, standsOut } from '@/lib/stats/flags'
import { habitUnit, HELP, outstanding } from '@/lib/stats/habits'

const Pending = () => <Skeleton role="status" aria-label="Loading" className="mt-4 h-24" />

type FlagsBlockProps = { team: string; window?: string; bothSides?: boolean }

export function FlagsBlock({ team, window, bothSides }: FlagsBlockProps) {
  const q = useFlags(team, { window })
  const habits = ok(useHabits(team, { window }).data)?.habits ?? []
  const { habit, habitRow, row } = useAccuracyRows()
  const d = ok(q.data)
  const err = errorOf(q.data)
  if (q.isPending) return <Pending />
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  if (!d) return null
  const calls: Call[] = [
    ...d.flags.filter(standsOut).map((f) => ({
      id: `${f.kind}${f.subject}${f.side}`,
      flag: f,
      text: flagText(f),
      share: { count: f.count, total: f.total },
      unit: flagUnit(f),
      league: f.league,
      test: row(f.kind),
    })),
    ...outstanding(habits.filter((h) => habit(h.key, h.side) === AccuracyResult.holds_up)).map(
      ({ h, text }) => ({
        id: `${h.key}${h.side}`,
        text,
        help: HELP[h.key],
        share: h.rate,
        unit: habitUnit(h.key),
        league: h.league,
        test: habitRow(h.key, h.side),
      }),
    ),
  ]
  if (calls.length === 0) return null
  return (
    <div className="mt-4">
      <Block
        mark="crosshair"
        title="Plan against these first"
        lead={`Where they differ from the league, and it kept coming back in later games.${bothSides ? ' Both sides.' : ''}`}
        sub="Only calls that beat a plain guess on later games. The line is the league."
      >
        <CallList items={calls} />
      </Block>
    </div>
  )
}

type Call = {
  id: string
  flag?: Flag
  text: string
  help?: string
  share: ShareValue
  unit: string
  league?: ShareValue | null
  test?: TestedCall
}

const flagSubject = (f: Flag) => {
  if (f.kind === AccuracyKind.operator_hold) return { kind: 'weapon', name: 'operator' } as const
  if (!f.subject) return undefined
  if (f.kind === AccuracyKind.operator_agent) return { kind: 'agent', name: f.subject } as const
  return { kind: 'map', name: f.subject } as const
}

function CallList({ items }: { items: Call[] }) {
  const all = useTop(items, 5)
  return (
    <>
      <BarList
        wide
        items={all.rows.map((c) => ({
          key: c.id,
          icon: c.flag && <SubjectIcon subject={flagSubject(c.flag)} />,
          label: c.text,
          hint: c.help,
          share: c.share,
          unit: c.unit,
          ref: c.league ?? undefined,
          note: <HoldsUp row={c.test} />,
        }))}
      />
      {all.toggle}
    </>
  )
}
