import { createFileRoute } from '@tanstack/react-router'
import { useAccuracy } from '@/api/generated'
import type { AccuracyOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { shown, tabOfKind, TABS } from '@/components/accuracy/accuracy-data'
import { RecordCard, TabGroup } from '@/components/accuracy/accuracy-sections'
import { Card } from '@/components/ui/card'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const q = useAccuracy()
  const r = ok(q.data)
  return (
    <>
      <PageHead title="Accuracy" />
      <Status pending={q.isPending} res={q.data} />
      {r && <Body r={r} />}
    </>
  )
}

function Body({ r }: { r: AccuracyOut }) {
  const rows = r.rows.filter(shown)
  const habits = r.habits.filter((h) => h.result !== 'too_few_games')
  const good = rows.filter((x) => x.better).length
  return (
    <>
      <Card asChild className="mt-(--g) p-(--g) shadow-1">
        <section>
          <p>
            We hide later games, make each call from the earlier ones, then count how often it held.
            Each call is set against a plain guess on the same tries.
          </p>
          <p className="mt-2 font-medium">
            {good} of {rows.length} calls did better than a guess.
          </p>
        </section>
      </Card>
      <div className="mt-(--g) grid gap-(--g)">
        {TABS.map((t) => {
          const mine = rows.filter((x) => tabOfKind(x.kind) === t.key)
          const hs = t.key === 'habits' ? habits : []
          return mine.length + hs.length > 0 ? (
            <TabGroup key={t.key} tab={t} rows={mine} habits={hs} />
          ) : null
        })}
      </div>
      <RecordCard kinds={r.history_only} />
    </>
  )
}
