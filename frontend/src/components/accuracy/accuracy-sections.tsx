import type { AccuracyHabit, AccuracyRow } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { SideDot } from '@/components/shared/icons'
import { Card } from '@/components/ui/card'
import { historyWords, kindWords, STATUS_WORDS } from '@/lib/stats/accuracy-words'
import { LABEL } from '@/lib/stats/habits'
import { percentOf } from '@/lib/stats/shapes'

type Counted = AccuracyRow & {
  ours: NonNullable<AccuracyRow['ours']>
  guess: NonNullable<AccuracyRow['guess']>
}

const counted = (r: AccuracyRow): r is Counted => !!r.ours && !!r.guess

const bar = (pct: number, cls: string) => (
  <span className="relative block h-2 rounded-full bg-track">
    <span
      className={`bar-fill absolute inset-y-0 left-0 block rounded-full ${cls}`}
      style={{ width: `${pct}%` }}
    />
  </span>
)

type RowsProps = { rows: AccuracyRow[] }

export function HeldBlock({ rows }: RowsProps) {
  return (
    <Block
      title="Holds up"
      sub="Each call was checked on games its rule never saw, next to a plain guess on the same tries."
    >
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No call has held up yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.kind} className="py-2 first:pt-0 last:pb-0">
              <span className="font-medium">{kindWords(r.kind)}</span>
              {counted(r) && (
                <span className="mt-1 grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 gap-y-1 text-label">
                  <span className="text-muted-foreground">Ours</span>
                  {bar(percentOf(r.ours), 'bg-chart-1')}
                  <Share share={r.ours} unit="tries" percent compact />
                  <span className="text-muted-foreground">Plain guess</span>
                  {bar(percentOf(r.guess), 'bg-chart-2')}
                  <Share share={r.guess} unit="tries" percent compact />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

type HistoryBlockProps = { rows: AccuracyRow[]; kinds: string[] }

export function HistoryBlock({ rows, kinds }: HistoryBlockProps) {
  return (
    <Block
      title="History only"
      sub="Shown as what happened, not as a forecast: the test did not find that earlier games predict later ones."
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.kind} className="py-2 first:pt-0 last:pb-0">
            {kindWords(r.kind)}
          </li>
        ))}
        {kinds.map((k) => (
          <li key={k} className="py-2 first:pt-0 last:pb-0">
            {historyWords(k)}
          </li>
        ))}
      </ul>
    </Block>
  )
}

export function TooFewCard({ rows }: RowsProps) {
  if (rows.length === 0) return null
  return (
    <Card asChild className="mt-4 p-5 shadow-1">
      <section>
        <h2 className="text-section font-semibold">{STATUS_WORDS.too_few_games}</h2>
        <p className="mt-1 text-label text-faint">Not enough games to test these calls yet.</p>
        <ul className="mt-3 divide-y divide-border">
          {rows.map((r) => (
            <li key={r.kind} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span>{kindWords(r.kind)}</span>
              {r.ours && <Share share={r.ours} unit="tries" />}
            </li>
          ))}
        </ul>
      </section>
    </Card>
  )
}

type HabitsBlockProps = { habits: AccuracyHabit[] }

export function HabitsCard({ habits }: HabitsBlockProps) {
  if (habits.length === 0) return null
  return (
    <Card asChild className="mt-4 p-5 shadow-1">
      <section>
        <h2 className="text-section font-semibold">Habits</h2>
        <ul className="mt-3 divide-y divide-border">
          {habits.map((h) => (
            <li
              key={`${h.habit}${h.side}`}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span className="flex items-center gap-2">
                {h.side ? <SideDot side={h.side} /> : null}
                {LABEL[h.habit]}
              </span>
              <span className={h.result === 'holds_up' ? 'font-medium' : 'text-muted-foreground'}>
                {STATUS_WORDS[h.result]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Card>
  )
}
