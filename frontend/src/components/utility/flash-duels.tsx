import { useOverview } from '@/api/generated'
import { Ring } from '@/components/shared/charts/ring'
import { Block } from '@/components/shared/layout/block'
import { ok } from '@/lib/query/api'

type FlashDuelsProps = { team: string; window?: string }

export function FlashDuelsBlock({ team, window }: FlashDuelsProps) {
  const d = ok(useOverview(team, { window }).data)?.duels
  if (!d) return null
  return (
    <Block
      mark="flash"
      title="Do flashes win duels?"
      few="first duels"
      lead="Over all their maps in this window."
      sub="First duels won, by whether a teammate flashed in the 2 s before the kill."
    >
      <div className="grid h-full grid-cols-2 xl:grid-cols-1 place-items-center gap-4 xl:*:max-w-46!">
        <Ring
          label="With a flash"
          share={d.with_flash}
          unit="first duels"
          look="fill-(--kind-flash)"
        />
        <Ring label="Without a flash" share={d.without_flash} unit="first duels" />
      </div>
    </Block>
  )
}
