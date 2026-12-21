import type { Habit, HabitKey } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { AccuracyResult } from '@/api/generated'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { LABEL } from '@/lib/stats/habits'
import { live, percentOf, solid } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'

const HELP: Record<HabitKey, string> = {
  pace: 'Rounds with the first kill in the first 20 s after the buy phase',
  trade: 'Their deaths avenged by a teammate within 5 s',
  operator_gun_buys: 'Half and full buys where they held an Operator',
  post_plant: 'Rounds won after the plant, on attack',
  spacing: 'Attackers far from the group when the spike goes down',
  pistol: 'First round of each half',
  utility_5: 'Share of their casts in the first 5 s after the buy phase',
  light_buy: 'Rounds after a lost pistol bought light, with 4,000 credits or more',
  comp: 'The five agents they field most on this map',
}

const gapOf = (h: Habit) =>
  solid(h.rate) && h.league && live(h.league) ? percentOf(h.rate) - percentOf(h.league) : 0

// The habits furthest from the league first; the ones without a sample last.
export const byGap = (rows: Habit[]) =>
  [...rows].sort(
    (a, b) =>
      Number(live(b.rate)) - Number(live(a.rate)) || Math.abs(gapOf(b)) - Math.abs(gapOf(a)),
  )

// Every habit once: the team's dot, the league's ring and the distance between them.
export function HabitBoard({ rows }: { rows: Habit[] }) {
  const { habit } = useAccuracyRows()
  return (
    <Block
      title="How do they differ from the league?"
      sub="Each habit as a share of its rounds, the biggest difference first. The league is every other team in the same window and map. A tested habit came back in later games more often than a plain guess."
    >
      <p className="mb-3 flex flex-wrap gap-4 text-label text-muted-foreground" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-primary" /> this team
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-foreground/60" /> league
        </span>
      </p>
      <ul className="divide-y divide-border">
        {byGap(rows).map((x) => (
          <li
            key={`${x.key}${x.side}`}
            className="grid items-center gap-x-6 gap-y-1 py-2.5 sm:grid-cols-[15rem_minmax(0,1fr)_11rem]"
          >
            <span className="flex items-center gap-2">
              <Hint tip={HELP[x.key]}>
                <span className="font-medium">{LABEL[x.key]}</span>
                {x.side && (
                  <span className="block text-label text-muted-foreground">
                    on {sideWord(x.side)}
                  </span>
                )}
              </Hint>
              {habit(x.key, x.side) === AccuracyResult.holds_up && (
                <span className="rounded-sm border border-brand px-1 text-caption text-accent-text">
                  tested
                </span>
              )}
            </span>
            <Dumbbell h={x} />
            <Share share={x.rate} unit="rounds" percent className="sm:text-right" />
          </li>
        ))}
      </ul>
    </Block>
  )
}

function Dumbbell({ h }: { h: Habit }) {
  const us = live(h.rate) ? percentOf(h.rate) : undefined
  const them = h.league && live(h.league) ? percentOf(h.league) : undefined
  return (
    <span className="relative mx-2 block h-4">
      <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden />
      {us !== undefined && them !== undefined && (
        <span
          aria-hidden
          className="absolute top-1/2 h-1 -translate-y-1/2 bg-primary/40"
          style={{ left: `${Math.min(us, them)}%`, width: `${Math.abs(us - them)}%` }}
        />
      )}
      {them !== undefined && (
        <span
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground/60 bg-card"
          style={{ left: `${them}%` }}
        >
          <span className="sr-only">
            League {h.league!.count} of {h.league!.total} ({them}%)
          </span>
        </span>
      )}
      {us !== undefined && (
        <span
          aria-hidden
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
          style={{ left: `${us}%`, opacity: solid(h.rate) ? 1 : 0.4 }}
        />
      )}
    </span>
  )
}
