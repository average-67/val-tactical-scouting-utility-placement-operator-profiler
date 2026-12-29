import { useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAccuracy } from '@/api/generated'
import type { AccuracyOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { habitRows, shown, tabOfKind, TABS } from '@/components/accuracy/accuracy-data'
import { GamesTested, HowWeCheck, Scoreboard } from '@/components/accuracy/accuracy-method'
import { RecordCard, TabGroup } from '@/components/accuracy/accuracy-sections'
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
  // braces: in Chrome `scrollIntoView` returns a promise, which React would call as a clean-up
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  return (
    <div className="mt-(--g) grid gap-(--g) [&_section]:[content-visibility:visible]">
      <HowWeCheck />
      <GamesTested />
      <Scoreboard rows={rows} />
      {TABS.map((t) => {
        const mine = rows.filter((x) => tabOfKind(x.kind) === t.key)
        return mine.length > 0 ? <TabGroup key={t.key} tab={t} rows={mine} /> : null
      })}
      <RecordCard kinds={r.history_only} />
    </div>
  )
}
