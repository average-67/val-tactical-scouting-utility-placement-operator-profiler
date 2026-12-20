import { useState } from 'react'
import type { HistoryRound } from '@/api/generated'
import { RoundWinner } from '@/api/generated'
import { cn } from '@/lib/utils'

const chanceText = (r: HistoryRound) =>
  r.chance_before === null ? 'no chance known' : `${Math.round(r.chance_before)}% chance before`

// Score after the round, counted from the strip itself: team rounds first.
const scoreAfter = (rounds: HistoryRound[], n: number) => {
  const upto = rounds.filter((r) => r.number <= n)
  const won = upto.filter((r) => r.winner === RoundWinner.team).length
  return `${won}:${upto.length - won}`
}

type RoundStripProps = { rounds: HistoryRound[]; team: string }

// One cell per round: filled when the team won it; ringed for the 3 turning rounds.
// Win chance is the only percent; it is a record of what the odds were, not a forecast.
export function RoundStrip({ rounds, team }: RoundStripProps) {
  const [open, setOpen] = useState<number>()
  if (rounds.length === 0) return null
  const turning = rounds.filter((r) => r.turning)
  const sel = rounds.find((r) => r.number === open)
  return (
    <div className="mt-1.5 sm:col-span-2">
      <ol
        className="flex flex-wrap gap-0.5"
        aria-label={`Rounds of the map, filled where ${team} won, ringed where the odds were against the winner`}
      >
        {rounds.map((r) => {
          const won = r.winner === RoundWinner.team
          return (
            <li key={r.number}>
              <button
                type="button"
                aria-pressed={open === r.number}
                title={`Round ${r.number}: ${won ? 'won' : 'lost'}, ${chanceText(r)}${r.turning ? ', turning round' : ''}`}
                onClick={() => setOpen(open === r.number ? undefined : r.number)}
                className={cn(
                  'block size-3.5 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring',
                  won ? 'bg-primary' : 'bg-track',
                  r.turning && 'ring-2 ring-foreground',
                  open === r.number && 'outline-2 outline-offset-1 outline-foreground',
                )}
              >
                <span className="sr-only">
                  Round {r.number}: {won ? 'won' : 'lost'}, {chanceText(r)}
                  {r.turning && ', turning round'}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      {sel && (
        <p className="mt-1 text-label" role="status">
          Round {sel.number}: {sel.winner === RoundWinner.team ? 'won' : 'lost'} by {team}, score{' '}
          {scoreAfter(rounds, sel.number)} after it, {chanceText(sel)}.
        </p>
      )}
      {turning.length > 0 && (
        <p className="mt-1 text-caption text-faint">
          Ringed: the 3 rounds the win chance called least likely for the team that won them
          {' ('}
          {turning.map((r) => `round ${r.number}, ${chanceText(r)}`).join('; ')})
        </p>
      )}
    </div>
  )
}
