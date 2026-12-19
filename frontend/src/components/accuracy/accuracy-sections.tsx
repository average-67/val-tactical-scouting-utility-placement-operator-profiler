import { Evidence } from '@/api/generated'
import type { BuyLeague, EvalRow } from '@/api/generated'
import { heldWord } from '@/lib/stats/flags'
import type { HabitNote } from '@/lib/stats/habits'
import { cn } from '@/lib/utils'
import { Hint } from '@/components/shared/hint'
import { RateText } from '@/components/shared/rate'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { SideDot } from '@/components/shared/icons'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { EVAL, TEST, noteName, num, sample } from './accuracy-notes'

type NotesProps = { notes: HabitNote[] }

export function HeldBlock({ notes }: NotesProps) {
  return (
    <Block
      title="Which habits held up?"
      sub="Tested on all teams: earlier maps against later maps. Held habits get a plan line on the Habits page."
    >
      <ul className="divide-y divide-border">
        {notes.map((n) => (
          <li key={n.key} className="grid grid-cols-[1fr_auto] gap-x-3 py-2 first:pt-0 last:pb-0">
            <span className="flex items-center gap-2 font-medium">
              {n.side ? <SideDot side={n.side} /> : null}
              {noteName(n)}
            </span>
            <span
              className={cn(
                'text-right',
                n.evidence === Evidence.repeats ? 'font-medium text-positive' : 'text-faint',
              )}
            >
              {heldWord(n.evidence)}
            </span>
            <span className="xn col-span-2">{sample(n)}</span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

type LeagueBlockProps = { league: BuyLeague }

export function LeagueBlock({ league }: LeagueBlockProps) {
  return (
    <Block
      title="Operator rounds across the league"
      sub="All teams, all kept maps; the baseline behind the Operator page."
    >
      <BarList
        refName="none"
        items={[
          { key: 'held', label: 'Rounds with one held', rate: league.held },
          { key: 'with', label: 'Won with one', rate: league.won_with },
          { key: 'without', label: 'Won without one', rate: league.won_without },
        ]}
      />
    </Block>
  )
}

type EvaluationCardProps = { rows: EvalRow[] }

export function EvaluationCard({ rows }: EvaluationCardProps) {
  return (
    <Card asChild className="relative mt-4 overflow-x-auto p-5 shadow-1">
      <section>
        <h2 className="text-section font-semibold">
          <Hint
            side="right"
            tip="Each team's earlier maps against its later ones, next to the league's most common choice on the same later maps"
          >
            How often did the earlier habit name what came next?
          </Hint>
        </h2>
        <Table className="mt-3 min-w-[560px]">
          <TableHeader>
            <TableRow>
              <TableHead>What the page names</TableHead>
              <TableHead className="text-center">Right, from their habit</TableHead>
              <TableHead className="text-center">Right, from the league</TableHead>
              <TableHead className="pl-6">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((e) => (
              <TableRow key={e.kind} className="row-live h-9">
                <TableHead scope="row" className="py-0 font-normal">
                  {EVAL[e.kind] ?? e.kind}
                </TableHead>
                <TableCell className="text-center tabular-nums">
                  <RateText rate={e.hit} tip />
                </TableCell>
                <TableCell className="text-center tabular-nums">
                  {e.league ? <RateText rate={e.league} tip /> : '—'}
                </TableCell>
                <TableCell
                  className={cn(
                    'pl-6',
                    e.evidence === Evidence.repeats ? 'font-medium text-positive' : 'text-faint',
                  )}
                >
                  {e.evidence === Evidence.repeats ? 'Beats the league' : 'No clear gain'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </Card>
  )
}

export function AllTestsCard({ notes }: NotesProps) {
  return (
    <Card asChild className="mt-6 shadow-1 p-5">
      <details>
        <summary className="cursor-pointer text-section font-semibold">Show all tests</summary>
        <div className="mt-3 overflow-x-auto">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Habit</TableHead>
                <TableHead>What was tested</TableHead>
                <TableHead className="text-right">Maps / teams</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead className="text-center">Range</TableHead>
                <TableHead className="text-center">Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notes.map((n) => (
                <TableRow key={n.key} className="row-live h-9">
                  <TableCell>{noteName(n)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {TEST[n.statistic]}
                    {n.baseline !== null && (
                      <span className="text-faint"> (chance level {n.baseline.toFixed(2)})</span>
                    )}
                  </TableCell>
                  <TableCell className="xn text-right">
                    {n.maps.toLocaleString('en')} / {n.teams}
                  </TableCell>
                  <TableCell className="xn text-right">{num(n.value)}</TableCell>
                  <TableCell className="xn text-center">
                    {num(n.low)} to {num(n.high)}
                  </TableCell>
                  <TableCell className="text-center">{heldWord(n.evidence)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </Card>
  )
}

export function NotesCard() {
  return (
    <Card asChild className="mt-3 shadow-1 p-5">
      <details>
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
        </ul>
      </details>
    </Card>
  )
}
