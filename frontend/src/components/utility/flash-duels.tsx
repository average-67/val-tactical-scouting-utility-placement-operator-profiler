import { useOverview } from '@/api/generated'
import { Ring } from '@/components/shared/charts/ring'
import { Block } from '@/components/shared/layout/block'
import { ok } from '@/lib/query/api'

type FlashDuelsProps = { team: string; window?: string; aside?: string }

export function FlashDuelsBlock({ team, window, aside }: FlashDuelsProps) {
  const d = ok(useOverview(team, { window }).data)?.duels
  if (!d) return null
  return (
    <Block
      mark="flash"
      title="Flash duels"
      few="first duels"
      sub="First duels won, by whether a teammate flashed in the 2 s before the kill."
      aside={aside}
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
