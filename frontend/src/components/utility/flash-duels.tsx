import { useOverview } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { ok } from '@/lib/query/api'

type FlashDuelsProps = { team: string; window?: string }

export function FlashDuelsBlock({ team, window }: FlashDuelsProps) {
  const d = ok(useOverview(team, { window }).data)?.duels
  if (!d) return null
  return (
    <Block
      mark="flash"
      title="Do flashes win them the first duel?"
      lead="Over all their maps in this window."
      sub="First duels won, by whether a teammate flashed in the 2 s before the kill."
    >
      <PairBars
        names={['With a flash', 'Without a flash']}
        unit="first duels"
        items={[{ key: 'duels', label: 'First duels won', a: d.with_flash, b: d.without_flash }]}
      />
    </Block>
  )
}
