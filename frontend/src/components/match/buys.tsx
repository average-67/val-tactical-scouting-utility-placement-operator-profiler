import type { Buy, RoundBuys } from '@/api/generated'
import { Gun } from '@/components/shared/pictures/icons'
import { TeamName } from '@/components/shared/layout/names'
import type { TipRow } from '@/lib/stats/tip'
import { BUY } from '@/lib/text/format'

const credits = (value: number) => `${value.toLocaleString('en-US')} credits`

const wordOf = ({ kind }: Buy) => (kind === 'pistol' ? 'Pistol round' : kind && BUY[kind])

export const boughtRow = (name: string, buy: Buy): TipRow[] =>
  buy.loadout === null
    ? []
    : [{ name: `${name} bought`, value: credits(buy.loadout), note: wordOf(buy) || undefined }]

type BuysProps = { buys: RoundBuys; team: string; opponent: string }

export function Buys({ buys, team, opponent }: BuysProps) {
  const rows = [
    { slug: team, buy: buys.team },
    { slug: opponent, buy: buys.opponent },
  ]
  return (
    <dl className="my-4 grid gap-x-10 gap-y-3 @2xl:grid-cols-2">
      {rows.map(({ slug, buy }) => (
        <div key={slug} className="grid content-start gap-1.5">
          <dt className="flex items-baseline gap-2 font-semibold">
            <TeamName slug={slug} />
            <span className="text-label font-normal text-muted-foreground tabular-nums">
              {[wordOf(buy), buy.loadout !== null && credits(buy.loadout)]
                .filter(Boolean)
                .join(', ')}
            </span>
          </dt>
          <dd className="flex min-h-7 flex-wrap items-center gap-x-5 gap-y-2">
            {buy.guns.length > 0 ? (
              buy.guns.map((gun) => <Gun key={gun} weapon={gun} width={64} />)
            ) : (
              <span className="text-label text-muted-foreground">Sidearms only</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
