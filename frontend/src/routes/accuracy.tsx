import { createFileRoute } from '@tanstack/react-router'
import { useReference } from '@/api/generated'
import type { HabitNote, HabitTest, ReferenceOut } from '@/api/generated'
import { BarList, Block, Grid2, SideDot, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { PageHead, Status } from '@/components/scout/shell'
import { LABEL } from '@/lib/habits'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/accuracy')({ component: Method })

const TEST: Record<HabitTest, string> = {
  correlation: 'Teams that did it more early on kept doing it more later',
  brier_skill: "A team's early rate forecast its later games better than the league rate",
  share_gain: "A team's early favourites came back more often than chance",
}
const OUTLINE: Record<string, string> = { attacker_spawn: 'Attacker spawn', defender_spawn: 'Defender spawn', plant_site: 'Plant site' }
const noteName = (n: HabitNote) => `${LABEL[n.key]}${n.side ? `, ${n.side === 'attacker' ? 'attack' : 'defence'}` : ''}`
const num = (v: number | null) => (v === null ? '—' : v.toFixed(2))
const sample = (n: HabitNote) => `${n.maps.toLocaleString('en')} maps · ${n.teams} teams`

function Method() {
  const q = useReference()
  const r = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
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
          were tested on every team in the data: a team's earlier maps predicted its later ones. Habits that did not hold are shown as history only.
        </>
      ),
    },
  ]
  return (
    <>
      <Verdict question="Can you trust the habits?" lines={lines} empty="No test results yet." />
      <Grid2>
        <Block title="Which habits held up?" sub="Tested on all teams: earlier maps against later maps. Held habits get a plan line on the Habits page.">
          <ul className="divide-y divide-border">
            {r.habit_notes.map((n) => (
              <li key={`${n.key}${n.side}`} className="grid grid-cols-[1fr_auto] gap-x-3 py-2 first:pt-0 last:pb-0">
                <span className="flex items-center gap-2 font-medium">
                  {n.side ? <SideDot side={n.side} /> : null}
                  {noteName(n)}
                </span>
                <span className={cn('text-right', n.repeats ? 'font-medium text-positive' : 'text-faint')}>{n.repeats ? 'Held' : 'History only'}</span>
                <span className="xn col-span-2">{sample(n)}</span>
              </li>
            ))}
          </ul>
        </Block>
        <Block title="Operator rounds across the league" sub="All teams, all kept maps; the baseline behind the Operator page.">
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
      <details className="mt-6 rounded-lg border border-border bg-card shadow-1 p-5">
        <summary className="cursor-pointer text-section font-semibold">Show all tests</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Habit</th>
                <th className="py-1.5 font-medium">What was tested</th>
                <th className="py-1.5 text-right font-medium">Maps · teams</th>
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
                    {n.baseline !== null && <span className="text-faint"> (chance level {n.baseline.toFixed(2)})</span>}
                  </td>
                  <td className="xn text-right">
                    {n.maps.toLocaleString('en')} · {n.teams}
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
          <li>A habit holds when a team's earlier maps predict its later ones across all teams. Otherwise it is history only.</li>
          <li>Score above 0 means earlier games forecast later ones; the range comes from resampling teams.</li>
          <li>Map outline labels: {r.outline_labels.map((l) => OUTLINE[l] ?? l).join(', ')}.</li>
        </ul>
      </details>
    </>
  )
}
