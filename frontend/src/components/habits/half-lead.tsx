import { useOverview } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { ok } from '@/lib/query/api'

type HalfLeadBlockProps = { team: string; window?: string }

export function HalfLeadBlock({ team, window }: HalfLeadBlockProps) {
  const lead = ok(useOverview(team, { window }).data)?.between_maps.half_lead_held
  if (!lead || lead.total === 0) return null
  return (
    <Block
      className="mt-4"
      title="Do they hold a lead at half time?"
      sub="Maps won, out of the maps where they led after 12 rounds. Counted, not a forecast."
    >
      <BarList
        unit="maps"
        refName="even split"
        items={[{ key: 'lead', label: 'Lead held', share: lead, ref: 50 }]}
      />
    </Block>
  )
}
