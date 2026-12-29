import type { Habit, HabitKey, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Glyph } from '@/components/shared/glyph'
import { Block, Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import type { GlyphName } from '@/lib/game/glyphs'
import { habitUnit, HELP, LABEL, outstanding } from '@/lib/stats/habits'
import { live, percentOf, solid } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'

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

const markFor = (name: GlyphName = 'pin') => (
  <Glyph name={name} className="size-[18px] shrink-0 text-brand" />
)

const sided = (x: Habit) => (x.key === 'pace' || x.key === 'trade') && x.side

/** The answer of the page: the habit furthest from the league. */
export function HabitVerdict({ rows }: { rows: Habit[] }) {
  const [top] = outstanding(rows)
  return (
    <Verdict
      line={
        top && {
          lead: `${top.text}${sided(top.h) ? ` on ${sideWord(top.h.side!)}` : ''} than the league.`,
          rest: (
            <>
              <Share share={top.h.rate} unit={habitUnit(top.h.key)} percent />, the league{' '}
              {percentOf(top.h.league!)}%.{top.note && ` ${top.note}.`}
            </>
          ),
        }
      }
      empty="They play close to the league."
    />
  )
}

export function HabitBoard({ rows, extra }: { rows: Habit[]; extra: Extra[] }) {
  const { habitRow } = useAccuracyRows()
  return (
    <Block
      mark="crosshair"
      title="How do they differ from the league?"
      sub="The league is all other teams on the same maps and dates."
      lead="Biggest difference first: bar far from the line, plan for it."
    >
      <BarList
        wide
        items={[
          ...byGap(rows).map((x) => ({
            key: `${x.key}${x.side}`,
            icon: markFor(MARKS[x.key]),
            label: `${LABEL[x.key]}${sided(x) ? `, ${sideWord(x.side!)}` : ''}`,
            hint: HELP[x.key],
            share: x.rate,
            test: live(x.rate) ? { row: habitRow(x.key, x.side) } : undefined,
            unit: habitUnit(x.key),
            ref: x.league ?? undefined,
          })),
          ...extra.map((x) => ({
            key: x.label,
            icon: markFor(),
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
