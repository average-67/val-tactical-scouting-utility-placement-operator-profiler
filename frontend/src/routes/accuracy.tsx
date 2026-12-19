import { createFileRoute } from '@tanstack/react-router'
import { useReference, Evidence } from '@/api/generated'
import type { ReferenceOut } from '@/api/generated'
import { Grid2, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { PageHead, Status } from '@/components/page-head/page-head'
import { habitNotes } from '@/lib/stats/habits'
import { ok } from '@/lib/query/api'
import {
  AllTestsCard,
  EvaluationCard,
  HeldBlock,
  LeagueBlock,
  NotesCard,
} from '@/components/accuracy/accuracy-sections'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const q = useReference()
  const r = ok(q.data)
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} res={q.data} />
      {r && <Body r={r} />}
    </>
  )
}

type BodyProps = { r: ReferenceOut }

function Body({ r }: BodyProps) {
  const notes = habitNotes(r.tests)
  const held = notes.filter((n) => n.evidence === Evidence.repeats).length
  const total = notes.length
  const lines: Line[] = [
    {
      lead: `${held} of ${total} habits held up in later games.`,
      rest: (
        <>
          <span className="xn">
            {held}/{total} habits
          </span>{' '}
          were tested on every team in the data: a team's earlier maps predicted its later ones.
          Habits that did not hold are shown as history only.
        </>
      ),
    },
  ]
  return (
    <>
      <Verdict lines={lines} empty="No test results yet." />
      <Grid2>
        <HeldBlock notes={notes} />
        <LeagueBlock league={r.buy_league} />
      </Grid2>
      {!!r.evaluation?.length && <EvaluationCard rows={r.evaluation} />}
      <AllTestsCard notes={notes} />
      <NotesCard />
    </>
  )
}
