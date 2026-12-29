import type { Habit, HabitKey, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Glyph } from '@/components/shared/glyph'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block, Note } from '@/components/shared/layout'
import { splash } from '@/lib/game/head-art'
import { habitArt, numbers } from './call-art'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { habitId, habitName, habitUnit, HELP, outstanding } from '@/lib/stats/habits'
import { live, numberOf, percentOf, percentText, solid } from '@/lib/stats/shapes'
import { againstLine, tip } from '@/lib/stats/tip'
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

type HabitMarkProps = { of?: HabitKey }

export function HabitMark({ of }: HabitMarkProps) {
  const name = (of && MARKS[of]) ?? 'pin'
  return (
    <span data-tone={TONE[name]} className="shrink-0 text-tone">
      <Glyph name={name} className="size-[18px]" />
    </span>
  )
}

/** What stands out most, and the next two: the board below leaves them out. */
export function useHabitTiles(rows: Habit[], map?: string, chosen?: string) {
  const { habitRow } = useAccuracyRows()
  const [top, ...next] = outstanding(rows).slice(0, 3)
  const test = (h: Habit) => <HoldsUp row={habitRow(h.key, h.side)} />
  const art = top && habitArt(top.h)
  return {
    said: outstanding(rows)
      .slice(0, 3)
      .map((x) => habitId(x.h)),
    tiles: [
      <Hero
        key="answer"
        mark="crosshair"
        title="What sets them apart?"
        lead="The habit furthest from the league."
        sub="The league is all other teams on the same maps and dates."
        name={top ? top.text : 'Close to the league'}
        note={top?.h.side && `On ${sideWord(top.h.side)}`}
        test={top && test(top.h)}
        ground={map && splash(map)}
        art={art?.art}
        stats={
          top && [
            {
              label: 'This team',
              ...numberOf(top.h.rate, habitUnit(top.h.key)),
              league: `league ${percentText(top.h.league!)}`,
              tip: tip(
                'This team',
                againstLine(top.h.rate, top.h.league, undefined, habitUnit(top.h.key)),
              ),
            },
          ]
        }
      >
        {top ? top.note && `${top.note}.` : 'No habit is far from how other teams play.'}
      </Hero>,
      ...next.map((x) => (
        <PictureTile
          key={habitId(x.h)}
          name={x.h.side ? `On ${sideWord(x.h.side)}` : 'Both sides'}
          on={chosen === habitId(x.h)}
          call={{
            title: x.text,
            ...numbers(x.h.rate, habitUnit(x.h.key), x.h.league),
            art: habitArt(x.h).art,
            test: test(x.h),
          }}
        />
      )),
    ],
  }
}

type HabitBoardProps = { rows: Habit[]; extra: Extra[]; chosen?: string }

export function HabitBoard({ rows, extra, chosen }: HabitBoardProps) {
  const { habitRow } = useAccuracyRows()
  return (
    <Block
      mark="crosshair"
      title="The rest against the league"
      sub="The league is all other teams on the same maps and dates."
      lead="Biggest difference first: a bar far from the line is a habit to plan for."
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
