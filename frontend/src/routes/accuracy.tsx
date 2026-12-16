import { createFileRoute } from '@tanstack/react-router'
import { useReference } from '@/api/generated'
import type { EvalKind, HabitNote, HabitTest, ReferenceOut } from '@/api/generated'
import { RateText } from '@/components/shared/rate'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, Verdict } from '@/components/shared/layout'
import { SideDot } from '@/components/shared/icons'
import type { Line } from '@/components/shared/layout'
import { PageHead, Status } from '@/components/page-head/page-head'
import { sideWord } from '@/lib/text/format'
import { LABEL } from '@/lib/stats/habits'
import { cn } from '@/lib/utils'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

const TEST: Record<HabitTest, string> = {
  correlation: 'Teams that did it more early on kept doing it more later',
  brier_skill: "A team's early rate forecast its later games better than the league rate",
  share_gain: "A team's early favourites came back more often than chance",
}
const EVAL: Record<EvalKind, string> = {
  veto_first_ban: 'Veto order: first ban',
  veto_pick: 'Veto order: pick',
  veto_decider: 'Veto order: decider',
  first_ban_in_event: 'First ban, later in the same event',
  comp: 'Top comp on a map',
  spots_own: 'Their habit spots',
  spots_standard: 'League-standard spots',
}
const OUTLINE: Record<string, string> = {
  attacker_spawn: 'Attacker spawn',
  defender_spawn: 'Defender spawn',
  plant_site: 'Plant site',
}
const noteName = (n: HabitNote) =>
  [LABEL[n.key], sideWord(n.side ?? undefined)].filter(Boolean).join(', ')
const num = (v: number | null) => (v === null ? '—' : v.toFixed(2))
const sample = (n: HabitNote) => `${n.maps.toLocaleString('en')} maps, ${n.teams} teams`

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

function Body({ r }: { r: ReferenceOut }) {
  const held = r.habit_notes.filter((n) => n.repeats).length
  const total = r.habit_notes.length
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
        <Block
          title="Which habits held up?"
          sub="Tested on all teams: earlier maps against later maps. Held habits get a plan line on the Habits page."
        >
          <ul className="divide-y divide-border">
            {r.habit_notes.map((n) => (
              <li
                key={`${n.key}${n.side}`}
                className="grid grid-cols-[1fr_auto] gap-x-3 py-2 first:pt-0 last:pb-0"
              >
                <span className="flex items-center gap-2 font-medium">
                  {n.side ? <SideDot side={n.side} /> : null}
                  {noteName(n)}
                </span>
                <span
                  className={cn(
                    'text-right',
                    n.repeats ? 'font-medium text-positive' : 'text-faint',
                  )}
                >
                  {n.repeats ? 'Held' : 'History only'}
                </span>
                <span className="xn col-span-2">{sample(n)}</span>
              </li>
            ))}
          </ul>
        </Block>
        <Block
          title="Operator rounds across the league"
          sub="All teams, all kept maps; the baseline behind the Operator page."
        >
          <BarList
            refName="none"
            items={[
              { key: 'held', label: 'Rounds with one held', rate: r.buy_league.held },
              { key: 'with', label: 'Won with one', rate: r.buy_league.won_with },
              { key: 'without', label: 'Won without one', rate: r.buy_league.won_without },
            ]}
          />
        </Block>
      </Grid2>
      {!!r.evaluation?.length && (
        <section className="mt-4 overflow-x-auto rounded-lg border border-border bg-card p-5 shadow-1">
          <h2 className="text-section font-semibold">
            How often did the earlier habit predict what came next?
          </h2>
          <p className="mt-0.5 text-label text-faint">
            Each team's earlier maps against its later ones, next to the league's most common choice
            on the same later maps
          </p>
          <table className="mt-3 w-full min-w-[560px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">What the page names</th>
                <th className="py-1.5 text-right font-medium">Right, from their habit</th>
                <th className="py-1.5 text-right font-medium">Right, from the league</th>
                <th className="py-1.5 pl-6 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {r.evaluation.map((e) => (
                <tr key={e.kind} className="row-live h-9 border-b border-border">
                  <th scope="row" className="text-left font-normal">
                    {EVAL[e.kind] ?? e.kind}
                  </th>
                  <td className="text-right">
                    <RateText rate={e.hit} />
                  </td>
                  <td className="text-right">
                    <RateText rate={e.league} />
                  </td>
                  <td
                    className={cn(
                      'pl-6',
                      e.beats_league ? 'font-medium text-positive' : 'text-faint',
                    )}
                  >
                    {e.beats_league ? 'Beats the league' : 'No clear gain'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <details className="mt-6 rounded-lg border border-border bg-card shadow-1 p-5">
        <summary className="cursor-pointer text-section font-semibold">Show all tests</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Habit</th>
                <th className="py-1.5 font-medium">What was tested</th>
                <th className="py-1.5 text-right font-medium">Maps / teams</th>
                <th className="py-1.5 text-right font-medium">Score</th>
                <th className="py-1.5 text-right font-medium">Range</th>
                <th className="py-1.5 pl-6 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {r.habit_notes.map((n) => (
                <tr key={`${n.key}${n.side}`} className="row-live h-9 border-b border-border">
                  <td>{noteName(n)}</td>
                  <td className="text-muted-foreground">
                    {TEST[n.test]}
                    {n.baseline !== null && (
                      <span className="text-faint"> (chance level {n.baseline.toFixed(2)})</span>
                    )}
                  </td>
                  <td className="xn text-right">
                    {n.maps.toLocaleString('en')} / {n.teams}
                  </td>
                  <td className="xn text-right">{num(n.value)}</td>
                  <td className="xn text-right">
                    {num(n.low)} to {num(n.high)}
                  </td>
                  <td className="pl-6">{n.repeats ? 'Held' : 'History only'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="mt-3 rounded-lg border border-border bg-card shadow-1 p-5">
        <summary className="cursor-pointer text-section font-semibold">Accuracy notes</summary>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li>
            A habit holds when a team's earlier maps predict its later ones across all teams.
            Otherwise it is history only.
          </li>
          <li>
            Score above 0 means earlier games forecast later ones; the range comes from resampling
            teams.
          </li>
          <li>Map outline labels: {r.outline_labels.map((l) => OUTLINE[l] ?? l).join(', ')}.</li>
        </ul>
      </details>
    </>
  )
}
