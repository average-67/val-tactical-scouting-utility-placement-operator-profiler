import { usePlayers } from '@/api/generated'
import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HeatCell } from '@/components/shared/heat-cell'
import { Tip } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { Gun } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { live, percentOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { killColumns, pistolOf, rifleSplit } from './guns-data'

const killsWith = (p: Player, w: string) => p.weapon_kills.find((k) => k.weapon === w)?.kills

type TheirGunsProps = { team: string; window?: string; map?: string }

// One row a player: the pistol they take, the rifle they prefer and what they kill with.
export function TheirGuns({ team, window, map }: TheirGunsProps) {
  const p = ok(usePlayers(team, { window, map }).data)
  const players = p?.players.filter((x) => x.guns.length > 0 || x.weapon_kills.length > 0) ?? []
  if (players.length === 0) return null
  const cols = killColumns(players)
  const top = Math.max(
    1,
    ...players.flatMap((x) =>
      cols.map((w) => killsWith(x, w)).map((s) => (live(s) ? percentOf(s) : 0)),
    ),
  )
  return (
    <Block
      title="Which guns does each player use?"
      sub="Pistol: held most in pistol rounds. Rifle: rounds with a Vandal against rounds with a Phantom. Kills by gun, out of all their kills, for the team's six top guns."
      lead="Redder: more of that player's kills."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Pistol, rifle and kills by player</caption>
          <thead>
            <tr className="text-label text-muted-foreground">
              <th scope="col" className="text-left font-normal">
                Player
              </th>
              <th scope="col" className="font-normal">
                Pistol rounds
              </th>
              <th scope="col" className="w-56 px-3 pb-1 font-normal">
                <span className="flex items-end justify-between">
                  <Gun weapon="vandal" width={56} />
                  <Gun weapon="phantom" width={56} />
                </span>
              </th>
              {cols.map((w) => (
                <th key={w} scope="col" className="pb-1 align-bottom font-normal">
                  <span className="flex flex-col items-center gap-0.5">
                    {w !== 'ability' && <Gun weapon={w} width={48} />}
                    <span className="text-caption">
                      {w === 'ability' ? 'Abilities' : capitalise(w)}
                    </span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((x) => (
              <Row key={x.name} p={x} cols={cols} top={top} />
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}

function Row({ p, cols, top }: { p: Player; cols: string[]; top: number }) {
  const pistol = pistolOf(p)
  const main = p.agents[0]?.agent
  return (
    <tr>
      <th scope="row" className="pr-2 text-left font-medium whitespace-nowrap">
        <span className="flex items-center gap-2">
          {main && <AgentIcon name={main} size={28} />}
          <span>
            <PlayerFlag handle={p.name} />
            {p.name}
          </span>
        </span>
      </th>
      <td className="px-2">
        {pistol && (
          <Tip tip={capitalise(pistol.weapon)}>
            <span className="flex flex-col items-center gap-0.5">
              <Gun weapon={pistol.weapon} width={46} />
              <span className="text-caption text-muted-foreground">
                <Share share={pistol.rounds} unit="rounds" compact percent />
              </span>
            </span>
          </Tip>
        )}
      </td>
      <td className="px-3">
        <Rifles p={p} />
      </td>
      {cols.map((w) => {
        const s = killsWith(p, w)
        return (
          <HeatCell
            key={w}
            share={s}
            top={top}
            tip={
              s
                ? `${p.name}: ${s.count} of ${s.total} kills with ${w === 'ability' ? 'abilities' : `the ${capitalise(w)}`} (${percentOf(s)}%)`
                : ''
            }
          />
        )
      })}
    </tr>
  )
}

// Vandal from the left, Phantom from the right, of the rounds they held either.
function Rifles({ p }: { p: Player }) {
  const s = rifleSplit(p)
  if (!s) return <span className="text-faint">—</span>
  return (
    <>
      <span aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden bg-track">
        <span className="bg-chart-1" style={{ width: `${percentOf(s.vandal)}%` }} />
        <span className="flex-1 bg-chart-2" />
      </span>
      <span className="mt-1 flex justify-between gap-2 text-caption text-muted-foreground">
        <span>Vandal</span>
        <span>Phantom</span>
      </span>
      <span className="flex justify-between gap-2 text-caption text-muted-foreground">
        <Share share={s.vandal} unit="rounds" compact percent />
        <Share share={s.phantom} unit="rounds" compact percent />
      </span>
    </>
  )
}
