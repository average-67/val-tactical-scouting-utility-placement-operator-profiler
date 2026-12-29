import { BuyKind, usePlayers } from '@/api/generated'
import { BUY_LIMIT } from '@/components/economy/economy-data'
import { BarList } from '@/components/shared/bars'
import { Hint } from '@/components/shared/hint'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { LEAGUE_LINE, Legend } from '@/components/shared/legend'
import { Share } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { ok } from '@/lib/query/api'
import { solid } from '@/lib/stats/shapes'
import { BUY, capitalise } from '@/lib/text/format'
import { boardOf } from './gun-board'

const BUYS = [BuyKind.pistol, BuyKind.half, BuyKind.full] as const
const BUY_TIP = { ...BUY_LIMIT, pistol: 'The first round of each half' }
const TOP = 4

type GunBuysProps = { team: string; window?: string; map?: string }

export function GunBuys({ team, window, map }: GunBuysProps) {
  const links = useLinks()
  const rows = ok(usePlayers(team, { window, map }).data)?.gun_wins ?? []
  if (rows.length === 0) return null
  return (
    <Block
      mark="credits"
      title="Guns by buy"
      sub="All five players together: how often one of them had the gun after the buy, out of all their rounds with that buy. On a force buy a pistol counts only when the player had no bigger gun."
      lead="The white line is the league."
    >
      <Legend items={[LEAGUE_LINE]} />
      <ul className="grid gap-3 md:grid-cols-3">
        {BUYS.filter((buy) => boardOf(rows, buy).length > 0).map((buy) => (
          <li key={buy} className="rounded-md bg-raised p-3">
            <h3 className="text-section font-semibold">
              <Hint tip={BUY_TIP[buy]}>{BUY[buy]}</Hint>
            </h3>
            <div className="mt-3">
              <BarList
                stacked
                nameLine={false}
                unit="player rounds"
                items={boardOf(rows, buy)
                  .slice(0, TOP)
                  .map((g) => ({
                    key: g.weapon,
                    label: capitalise(g.weapon),
                    icon: (
                      <span className="flex h-6 w-16 shrink-0 items-center">
                        <Gun weapon={g.weapon} width={60} />
                      </span>
                    ),
                    share: g.held,
                    link: links.gun(g.weapon, map),
                    ref: solid(g.league_held) ? g.league_held : undefined,
                    text: <Share share={g.held} unit="player rounds" percent compact />,
                  }))}
              />
            </div>
          </li>
        ))}
      </ul>
    </Block>
  )
}
