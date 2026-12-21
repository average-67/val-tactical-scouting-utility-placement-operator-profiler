import type { Habit, HabitsOut } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { BarList, PairBars } from '@/components/shared/bars'
import { Block, Grid2 } from '@/components/shared/layout'
import { SubjectIcon } from '@/components/habits/subject-icon'
import { TimelineStrip } from '@/components/shared/timeline-strip'
import { Share } from '@/components/shared/share'
import { seenSubject } from '@/lib/game/seen-most'
import { BUY } from '@/lib/text/format'
import { ChevronRight } from 'lucide-react'

type BonusBlockProps = { h: HabitsOut; who: string; lightBuy?: Habit }

// Records of what happened: no verdict, no "holds up".
export function BonusBlock({ h, who, lightBuy }: BonusBlockProps) {
  const b = h.bonus
  if (!b) return null
  const kinds = [BuyKind.eco, BuyKind.half, BuyKind.full]
  return (
    <Block
      title="What do they buy after a won pistol?"
      sub="Round 2 and round 14 after a pistol win, as a share of those rounds. What happened, not a forecast."
    >
      <BonusChain bonus={b} />
      <PairBars
        names={[who, 'League']}
        items={[
          ...kinds.flatMap((k) => {
            const a = b.buys[k]
            const l = b.league_buys[k]
            return a && l ? [{ key: k, label: `${BUY[k]} bought`, a, b: l }] : []
          }),
          { key: 'won', label: 'Round won', a: b.won, b: b.league_won },
        ]}
      />
      {lightBuy && (
        <BarList
          items={[
            {
              key: 'light',
              label: 'Light buy after a lost pistol',
              share: lightBuy.rate,
              hint: 'Rounds after a lost pistol bought light, with 4,000 credits or more. ',
            },
          ]}
        />
      )}
    </Block>
  )
}

type ChainProps = { bonus: NonNullable<HabitsOut['bonus']> }

// Won pistol, then the buy, then the round: three linked steps, each with its own x of n.
function BonusChain({ bonus: b }: ChainProps) {
  const kinds = [BuyKind.eco, BuyKind.half, BuyKind.full]
  const step = 'min-w-0 flex-1 space-y-1'
  const link = <ChevronRight aria-hidden className="size-4 shrink-0 text-faint" />
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className={step}>
        <h3 className="text-label text-muted-foreground">1. Pistol won</h3>
        <p className="tabular-nums">{b.won.total} rounds followed it</p>
      </div>
      {link}
      <div className={step}>
        <h3 className="text-label text-muted-foreground">2. Buy in the next round</h3>
        <ul className="space-y-0.5">
          {kinds.map((k) => {
            const s = b.buys[k]
            return (
              s && (
                <li key={k}>
                  {BUY[k]}: <Share share={s} unit="rounds" percent />
                </li>
              )
            )
          })}
        </ul>
      </div>
      {link}
      <div className={step}>
        <h3 className="text-label text-muted-foreground">3. Round won</h3>
        <p>
          <Share share={b.won} unit="rounds" percent />
        </p>
      </div>
    </div>
  )
}

type MacroStripProps = { h: HabitsOut }

export function MacroStrip({ h }: MacroStripProps) {
  const m = h.macro
  if (!m) return null
  return (
    <Block
      className="mt-4"
      title="How early do they act on attack?"
      sub="Seconds after the buy phase ends; each mark is a share of attack rounds. What happened, not a forecast."
    >
      <TimelineStrip
        axis="round"
        unit="rounds"
        marks={[
          { label: 'First kill', seconds: 20, sample: m.first_kill_before_20 },
          { label: 'Plant', seconds: 40, sample: m.plant_before_40 },
        ]}
      />
    </Block>
  )
}

type SeenMostProps = { h: HabitsOut }

export function SeenMostBlock({ h }: SeenMostProps) {
  const rows = h.seen_most ?? []
  if (rows.length === 0) return null
  return (
    <Grid2>
      <Block
        title="What do they do most often?"
        sub="Across spots, the Operator and habits; rows under 8 are left out. Counted, not a forecast."
      >
        <BarList
          wide
          unit="rounds or maps"
          items={rows.map((r) => ({
            key: r.label,
            label: r.label,
            icon: <SubjectIcon subject={seenSubject(r.label)} />,
            share: { count: r.count, total: r.total },
          }))}
        />
      </Block>
    </Grid2>
  )
}
