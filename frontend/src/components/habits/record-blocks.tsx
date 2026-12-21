import type { HabitsOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2 } from '@/components/shared/layout'
import { SubjectIcon } from '@/components/habits/subject-icon'
import { TimelineStrip } from '@/components/shared/timeline-strip'
import { seenSubject } from '@/lib/game/seen-most'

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
