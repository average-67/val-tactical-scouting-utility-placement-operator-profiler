import type { HistoryRound } from '@/api/generated'
import { RoundWinner } from '@/api/generated'
import { cn } from '@/lib/utils'

const chanceText = (r: HistoryRound) =>
  r.chance_before === null ? 'no chance known' : `${Math.round(r.chance_before)}% chance before`

type RoundStripProps = { rounds: HistoryRound[]; team: string }

// One cell per round: filled when the team won it; ringed for the 3 turning rounds.
// Win chance is the only percent; it is a record of what the odds were, not a forecast.
export function RoundStrip({ rounds, team }: RoundStripProps) {
  if (rounds.length === 0) return null
  const turning = rounds.filter((r) => r.turning)
  return (
    <div className="mt-1.5 sm:col-span-2">
      <ol
        className="flex flex-wrap gap-0.5"
        aria-label={`Rounds of the map, filled where ${team} won, ringed where the odds were against the winner`}
      >
        {rounds.map((r) => {
          const won = r.winner === RoundWinner.team
          return (
            <li
              key={r.number}
              title={`Round ${r.number}: ${won ? 'won' : 'lost'}, ${chanceText(r)}${r.turning ? ', turning round' : ''}`}
              className={cn(
                'size-3.5 rounded-sm',
                won ? 'bg-primary' : 'bg-track',
                r.turning && 'ring-2 ring-foreground',
              )}
            >
              <span className="sr-only">
                Round {r.number}: {won ? 'won' : 'lost'}, {chanceText(r)}
                {r.turning && ', turning round'}
              </span>
            </li>
          )
        })}
      </ol>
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
