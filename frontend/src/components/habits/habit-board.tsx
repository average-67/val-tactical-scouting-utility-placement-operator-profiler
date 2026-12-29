import type { Habit, HabitKey, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Glyph } from '@/components/shared/glyph'
import { Block, Note } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import type { GlyphName } from '@/lib/game/glyphs'
import { habitId, habitName, habitUnit, HELP } from '@/lib/stats/habits'
import { live, percentOf, solid } from '@/lib/stats/shapes'

const gapOf = (h: Habit) =>
  solid(h.rate) && h.league && live(h.league) ? percentOf(h.rate) - percentOf(h.league) : 0

export const byGap = (rows: Habit[]) =>
  [...rows].sort(
    (a, b) =>
      Number(live(b.rate)) - Number(live(a.rate)) || Math.abs(gapOf(b)) - Math.abs(gapOf(a)),
  )

type Extra = { label: string; help: string; share: ShareValue; unit: string }

const MARKS: Partial<Record<HabitKey, GlyphName>> = {
  pace: 'crosshair',
  trade: 'skull',
  operator_gun_buys: 'scope',
  post_plant: 'spike',
  spacing: 'pin',
  pistol: 'crosshair',
  utility_5: 'smoke',
  light_buy: 'credits',
  comp: 'shield',
}

type HabitMarkProps = { of?: HabitKey }

export const HabitMark = ({ of }: HabitMarkProps) => (
  <Glyph name={(of && MARKS[of]) ?? 'pin'} className="size-[18px] shrink-0 text-brand" />
)

type HabitBoardProps = { rows: Habit[]; extra: Extra[]; chosen?: string }

export function HabitBoard({ rows, extra, chosen }: HabitBoardProps) {
  const { habitRow } = useAccuracyRows()
  return (
    <Block
      mark="crosshair"
      title="How do they differ from the league?"
      sub="The league is all other teams on the same maps and dates."
      lead="Biggest difference first: bar far from the line, plan for it."
    >
      {chosen && !rows.some((x) => habitId(x) === chosen) && (
        <Note>The chosen habit has no rounds with these filters.</Note>
      )}
      <BarList
        wide
        chosen={chosen}
        items={[
          ...byGap(rows).map((x) => ({
            key: habitId(x),
            icon: <HabitMark of={x.key} />,
            label: habitName(x),
            hint: HELP[x.key],
            share: x.rate,
            test: live(x.rate) ? { row: habitRow(x.key, x.side) } : undefined,
            unit: habitUnit(x.key),
            ref: x.league ?? undefined,
          })),
          ...extra.map((x) => ({
            key: x.label,
            icon: <HabitMark />,
            label: x.label,
            hint: x.help,
            share: x.share,
            unit: x.unit,
          })),
        ]}
      />
    </Block>
  )
}
