import { useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAccuracy } from '@/api/generated'
import type { AccuracyOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { habitRows, shown, tabOfKind, TABS, usedAs } from '@/components/accuracy/accuracy-data'
import { GamesTested, HowWeCheck, Scoreboard } from '@/components/accuracy/accuracy-method'
import { CheckCard, HistoryCard, TabGroup } from '@/components/accuracy/accuracy-sections'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const q = useAccuracy()
  const r = ok(q.data)
  return (
    <>
      <PageHead
        title="Accuracy"
        sub="How often our calls were right on later games they had not seen."
      />
      <Status pending={q.isPending} res={q.data} />
      {r && <Body r={r} />}
    </>
  )
}

function Body({ r }: { r: AccuracyOut }) {
  const rows = [...r.rows, ...habitRows(r.habits)].filter(shown)
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  if (rows.length === 0) {
    return (
      <p className="mt-(--g) text-muted-foreground">
        No test has a result for this database yet. Run val-scout evaluate to fill this page.
      </p>
    )
  }
  return (
    <div className="mt-(--g) grid gap-(--g) [&_section]:[content-visibility:visible]">
      <HowWeCheck />
      <GamesTested />
      <Scoreboard rows={rows} />
      {TABS.map((t) => {
        const mine = usedAs(rows, 'call').filter((x) => tabOfKind(x.kind) === t.key)
        return mine.length > 0 ? <TabGroup key={t.key} tab={t} rows={mine} /> : null
      })}
      <HistoryCard rows={usedAs(rows, 'history')} />
      <CheckCard rows={usedAs(rows, 'check')} />
    </div>
  )
}
