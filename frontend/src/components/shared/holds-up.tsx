import { Link } from '@tanstack/react-router'
import { BadgeCheck, CircleDashed, History, type LucideIcon } from 'lucide-react'
import type { AccuracyKind } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { testLine, testUnit } from '@/lib/game/test-line'
import { STATUS_WORDS, WHY } from '@/lib/stats/accuracy-words'
import {
  type AccuracyRow,
  fraction,
  type HoldsStatus,
  pct,
  percentText,
  xOfN,
} from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { pairCard } from '@/lib/stats/tip-cards'

export type TestedCall = {
  kind: AccuracyKind | `habit.${string}`
  result: HoldsStatus
  ours?: AccuracyRow['ours']
  guess?: AccuracyRow['guess']
  sample?: AccuracyRow['sample']
  sample_unit?: AccuracyRow['sample_unit']
}

const ICON: Record<HoldsStatus, LucideIcon> = {
  holds_up: BadgeCheck,
  record_only: History,
  too_few_games: CircleDashed,
}

function testTip(row: TestedCall, unit?: string): TipCard {
  const { result, ours, guess } = row
  const title = STATUS_WORDS[result]
  const line = result === 'holds_up' && testLine(row, unit)
  if (!line || !ours || !guess) return { title, foot: [line || WHY[result]] }
  const counted = testUnit(unit)
  const note = counted ? xOfN(ours, counted) : fraction(ours)
  const sides = [
    { name: 'Our call', value: percentText(ours), part: pct(ours), note },
    {
      name: 'Plain guess',
      value: percentText(guess),
      part: pct(guess),
      look: 'bg-chart-5',
    },
  ]
  return {
    ...pairCard(title, sides, { sub: 'Right on later games' }),
    foot: [WHY[result]],
  }
}

type HoldsUpProps = { row?: TestedCall; unit?: string; label?: string }

export function HoldsUp({ row, unit, label }: HoldsUpProps) {
  if (!row) return null
  const word = STATUS_WORDS[row.result]
  const Icon = ICON[row.result]
  return (
    <Tip tip={testTip(row, unit)}>
      <Link
        to="/accuracy"
        hash={row.result === 'too_few_games' ? undefined : row.kind}
        aria-label={label ? `${label}: ${word}` : word}
        className="group/test relative ml-0.5 inline-flex items-center text-label text-muted-foreground outline-none before:content-['\200b'] hover:text-foreground max-md:-m-2.5 max-md:-ml-2 max-md:p-2.5"
      >
        {label && <span className="pr-1.5 whitespace-nowrap">{label}</span>}
        <span className="grid size-6 shrink-0 place-items-center rounded-md border border-input bg-foreground/10 transition group-hover/test:border-brand group-hover/test:bg-accent-tint group-focus-visible/test:outline-2 group-focus-visible/test:outline-ring group-active/test:scale-90">
          <Icon aria-hidden className="size-4" />
        </span>
      </Link>
    </Tip>
  )
}
