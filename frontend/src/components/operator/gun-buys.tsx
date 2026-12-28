import { BuyKind, usePlayers } from '@/api/generated'
import type { GunWin } from '@/api/generated'
import { BUY_LIMIT } from '@/components/economy/economy-data'
import { LeagueLine } from '@/components/shared/bars'
import { Hint } from '@/components/shared/hint'
import { Gun } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { ok } from '@/lib/query/api'
import { percentOf, shareText, solid } from '@/lib/stats/shapes'
import { BUY, capitalise } from '@/lib/text/format'
import { boardOf } from './gun-board'

const BUYS = [BuyKind.pistol, BuyKind.half, BuyKind.full] as const
const BUY_TIP = { ...BUY_LIMIT, pistol: 'The first round of each half' }
const TOP = 4

type GunBuysProps = { team: string; window?: string; map?: string }

export function GunBuys({ team, window, map }: GunBuysProps) {
  const rows = ok(usePlayers(team, { window, map }).data)?.gun_wins ?? []
  if (rows.length === 0) return null
  return (
    <Block
      mark="credits"
      title="Guns by buy"
      sub="All five players together: how often one of them had the gun after the buy, out of all their rounds with that buy. On a force buy a pistol counts only when the player had no bigger gun."
      lead="The white line is the league."
    >
      <ul className="grid gap-3 md:grid-cols-3">
        {BUYS.filter((buy) => boardOf(rows, buy).length > 0).map((buy) => (
          <li key={buy} className="rounded-md bg-raised p-3">
            <h3 className="text-section font-semibold">
              <Hint tip={BUY_TIP[buy]}>{BUY[buy]}</Hint>
            </h3>
            <ul className="mt-3 grid gap-3">
              {boardOf(rows, buy)
                .slice(0, TOP)
                .map((g) => (
                  <li key={g.weapon}>
                    <GunShare g={g} />
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </Block>
  )
}

function GunShare({ g }: { g: GunWin }) {
  const enough = solid(g.held)
  const name = capitalise(g.weapon)
  const league = solid(g.league_held)
    ? `, the league ${shareText(g.league_held, 'player rounds')}`
    : ''
  return (
    <Hint wide tip={`${name}: ${shareText(g.held, 'player rounds')}${league}`}>
      <span className="flex items-center gap-2">
        <span className="flex h-6 w-16 shrink-0 items-center">
          <Gun weapon={g.weapon} width={60} />
        </span>
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className="font-medium tabular-nums">
          {enough ? `${percentOf(g.held)}%` : `${g.held.count}/${g.held.total}`}
        </span>
      </span>
      <span className="relative mt-1.5 block h-1.5 rounded-full bg-track">
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-bar"
          style={{ width: `${percentOf(g.held)}%`, opacity: enough ? 1 : 0.5 }}
        />
        {solid(g.league_held) && <LeagueLine at={percentOf(g.league_held)} aria-hidden />}
      </span>
    </Hint>
  )
}
