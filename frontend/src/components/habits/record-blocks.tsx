import type { HabitsOut } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { TimelineStrip } from '@/components/shared/timeline-strip'

type MacroStripProps = { h: HabitsOut }

export function MacroStrip({ h }: MacroStripProps) {
  const m = h.macro
  if (!m) return null
  return (
    <Block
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
