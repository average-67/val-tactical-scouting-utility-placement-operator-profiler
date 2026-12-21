import type { Habit, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { AccuracyResult } from '@/api/generated'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { habitUnit, HELP, LABEL } from '@/lib/stats/habits'
import { live, percentOf, solid } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'

const gapOf = (h: Habit) =>
  solid(h.rate) && h.league && live(h.league) ? percentOf(h.rate) - percentOf(h.league) : 0

// The habits furthest from the league first; the ones without a sample last.
export const byGap = (rows: Habit[]) =>
  [...rows].sort(
    (a, b) =>
      Number(live(b.rate)) - Number(live(a.rate)) || Math.abs(gapOf(b)) - Math.abs(gapOf(a)),
  )

// A figure of another answer that reads like a habit: no league to compare with.
export type Extra = { label: string; help: string; share: ShareValue; unit: string }

// the two habits counted on both sides say which one; the rest have it in their name
const sided = (x: Habit) => (x.key === 'pace' || x.key === 'trade') && x.side

// Every habit once, as the bars of every other page: the team, and the league as the line.
export function HabitBoard({ rows, extra }: { rows: Habit[]; extra: Extra[] }) {
  const { habit } = useAccuracyRows()
  return (
    <Block
      title="How do they differ from the league?"
      sub="The league is all other teams on the same maps and dates."
      lead="Biggest difference first: bar far from the line, plan for it."
    >
      <BarList
        wide
        items={[
          ...byGap(rows).map((x) => ({
            key: `${x.key}${x.side}`,
            label: `${LABEL[x.key]}${sided(x) ? `, ${sideWord(x.side!)}` : ''}`,
            hint: `${HELP[x.key]}${
              habit(x.key, x.side) === AccuracyResult.holds_up
                ? '. Came back in later games when tested'
                : ''
            }: `,
            share: x.rate,
            unit: habitUnit(x.key),
            ref: x.league ?? undefined,
          })),
          ...extra.map((x) => ({
            key: x.label,
            label: x.label,
            hint: `${x.help}: `,
            share: x.share,
            unit: x.unit,
          })),
        ]}
      />
    </Block>
  )
}
