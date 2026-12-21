import { createFileRoute } from '@tanstack/react-router'
import { AccuracyResult, useAccuracy } from '@/api/generated'
import type { AccuracyOut } from '@/api/generated'
import { Verdict } from '@/components/shared/layout'
import { Grid2 } from '@/components/shared/layout'
import { PageHead, Status } from '@/components/page-head/page-head'
import { tally } from '@/components/accuracy/accuracy-data'
import { ok } from '@/lib/query/api'
import {
  HabitsCard,
  HeldBlock,
  HistoryBlock,
  SummaryStrip,
  TooFewCard,
} from '@/components/accuracy/accuracy-sections'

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

type BodyProps = { r: AccuracyOut }

function Body({ r }: BodyProps) {
  const by = (result: AccuracyResult) => r.rows.filter((x) => x.result === result)
  const held = by(AccuracyResult.holds_up)
  const tooFew = by(AccuracyResult.too_few_games).length
  return (
    <>
      <Verdict
        lines={[
          {
            lead: `${held.length} of ${r.rows.length} calls held up on games the rule never saw.`,
            rest: `${tooFew} of ${r.rows.length} had too few games to test; the rest are shown as what happened, not as a forecast.`,
          },
        ]}
        empty="No test results yet."
      />
      <SummaryStrip t={tally(r.rows)} />
      <Grid2>
        <HeldBlock rows={held} />
        <HistoryBlock rows={by(AccuracyResult.record_only)} kinds={r.history_only} />
      </Grid2>
      <TooFewCard rows={by(AccuracyResult.too_few_games)} />
      <HabitsCard habits={r.habits} />
    </>
  )
}
