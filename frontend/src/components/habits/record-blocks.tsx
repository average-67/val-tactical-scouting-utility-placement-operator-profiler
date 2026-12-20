import type { Habit, HabitsOut } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { BarList, PairBars } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip } from '@/components/shared/layout'
import { Kpi } from '@/components/shared/viz'
import { BUY } from '@/lib/text/format'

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

type MacroStripProps = { h: HabitsOut }

export function MacroStrip({ h }: MacroStripProps) {
  const m = h.macro
  if (!m) return null
  return (
    <KpiStrip>
      <Kpi label="First kill before 20 s, attack" share={m.first_kill_before_20} unit="rounds" />
      <Kpi label="Plant before 40 s, attack" share={m.plant_before_40} unit="rounds" />
    </KpiStrip>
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
          unit="rounds or maps"
          items={rows.map((r) => ({
            key: r.label,
            label: r.label,
            share: { count: r.count, total: r.total },
          }))}
        />
      </Block>
    </Grid2>
  )
}
