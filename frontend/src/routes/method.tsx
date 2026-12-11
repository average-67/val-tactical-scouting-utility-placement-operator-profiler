import { createFileRoute } from '@tanstack/react-router'
import { useReference } from '@/api/generated'
import type { HabitNote, HabitTest, ReferenceOut } from '@/api/generated'
import { BarList, Block, Grid2, KpiStrip, SideDot, useTop, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { RateText } from '@/components/scout/rate'
import { PageHead, Status } from '@/components/scout/shell'
import { Kpi } from '@/components/scout/viz'
import { LABEL } from '@/lib/habits'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/method')({ component: Method })

const TEST: Record<HabitTest, string> = {
  correlation: 'Teams that did it more early on kept doing it more later',
  brier_skill: "A team's early rate forecast its later games better than the league rate",
  share_gain: "A team's early favourites came back more often than chance",
}
const OUTLINE: Record<string, string> = { attacker_spawn: 'Attacker spawn', defender_spawn: 'Defender spawn', plant_site: 'Plant site' }
const noteName = (n: HabitNote) => `${LABEL[n.key]}${n.side ? `, ${n.side === 'attacker' ? 'attack' : 'defence'}` : ''}`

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
  const held = r.habit_notes.filter((n) => n.repeats)
  const lines: Line[] = [
    {
      lead: `${held.length} of ${r.habit_notes.length} habit tests held.`,
      rest: (
        <>
          <span className="xn">
            {held.length}/{r.habit_notes.length} tests
          </span>{' '}
          showed that a team's earlier games predict its later ones; the rest are shown as history only.
        </>
      ),
    },
    {
      lead: 'League-wide, the Operator is held in a small share of rounds.',
      rest: (
        <>
          Held in <RateText rate={r.buy_league.held} />; won with it <RateText rate={r.buy_league.won_with} />, without <RateText rate={r.buy_league.won_without} />.
        </>
      ),
    },
  ]
  const notes = useTop(r.habit_notes, 10)
  return (
    <>
      <Verdict question="How far can a coach trust these lists?" lines={lines} empty="No test results yet." />
      <KpiStrip>
        <Kpi label="Rounds with an Operator held, league" rate={r.buy_league.held} />
        <Kpi label="Rounds won with an Operator, league" rate={r.buy_league.won_with} league={r.buy_league.won_without} against="rounds without" />
        <Kpi label="Rounds won without one, league" rate={r.buy_league.won_without} />
      </KpiStrip>
      <Grid2>
        <Block title="Which habits carried to later games?" sub="Every team in the league: did the early games predict the later ones? Held habits get a plan line on the Habits page">
          <ul className="space-y-3">
            {r.habit_notes.map((n) => (
              <li key={`${n.key}${n.side}`} className="grid grid-cols-[1fr_auto] gap-x-3">
                <span className="flex items-center gap-2 font-medium">
                  {n.side ? <SideDot side={n.side} /> : null}
                  {noteName(n)}
                </span>
                <span className={cn('text-right', n.repeats ? 'font-medium text-positive' : 'text-faint')}>{n.repeats ? 'Held' : 'History only'}</span>
                <span className="text-label text-muted-foreground">{TEST[n.test]}</span>
                <span className="xn text-right">
                  {n.maps.toLocaleString('en')} maps · {n.teams} teams
                </span>
              </li>
            ))}
          </ul>
        </Block>
        <div className="space-y-6">
          <Block title="What does the league do with the Operator?" sub="All teams, all kept maps; the basis behind the Operator page">
            <BarList
              refName="none"
              items={[
                { key: 'held', label: 'Rounds with one held', rate: r.buy_league.held },
                { key: 'with', label: 'Won with one', rate: r.buy_league.won_with },
                { key: 'without', label: 'Won without one', rate: r.buy_league.won_without },
              ]}
            />
          </Block>
          <Block title="What is on the map outline?" sub="Labels the map pages draw over the minimap">
            <p className="text-muted-foreground">{r.outline_labels.map((l) => OUTLINE[l] ?? l).join(' · ')}</p>
          </Block>
        </div>
      </Grid2>
      <section className="mt-6 overflow-x-auto rounded-lg border border-border bg-card p-5">
        <h2 className="text-section font-semibold">All tests</h2>
        <table className="mt-3 w-full min-w-[520px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Habit</th>
              <th className="py-1.5 font-medium">What was tested</th>
              <th className="py-1.5 text-right font-medium">Maps · teams</th>
              <th className="py-1.5 pl-6 font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {notes.rows.map((n) => (
              <tr key={`${n.key}${n.side}`} className="row-live h-9 border-b border-border">
                <td>{noteName(n)}</td>
                <td className="text-muted-foreground">{TEST[n.test]}</td>
                <td className="xn text-right">{n.maps.toLocaleString('en')} · {n.teams}</td>
                <td className="pl-6">{n.repeats ? 'Held' : 'History only'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {notes.toggle}
      </section>
    </>
  )
}
