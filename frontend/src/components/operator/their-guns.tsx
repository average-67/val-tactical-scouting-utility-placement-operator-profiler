import { usePlayers } from '@/api/generated'
import type { Player, Share as ShareValue } from '@/api/generated'
import { HeatCell } from '@/components/shared/heat-cell'
import { Tip } from '@/components/shared/hint'
import { Block, Grid2 } from '@/components/shared/layout'
import { WeaponImage } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { live, percentOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { killColumns, pistolOf, rifleSplit } from './guns-data'

function Gun({ weapon, width }: { weapon: string; width: number }) {
  return hasWeaponImage(weapon) ? (
    <WeaponImage weapon={weapon} width={width} />
  ) : (
    <span className="text-caption text-muted-foreground">{capitalise(weapon)}</span>
  )
}

function RifleBlock({ players }: { players: Player[] }) {
  const rows = players.flatMap((p) => {
    const s = rifleSplit(p)
    return s ? [{ name: p.name, ...s }] : []
  })
  if (rows.length === 0) return null
  return (
    <Block
      title="Vandal or Phantom?"
      sub="The share of the rounds each player held a rifle, split between the two. Rounds they held either at the end of the buy phase."
    >
      <div className="mb-2 flex justify-between text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-chart-1" />
          Vandal
        </span>
        <span className="flex items-center gap-1.5">
          Phantom
          <span aria-hidden className="size-2 rounded-full bg-chart-2" />
        </span>
      </div>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.name}>
            <div className="mb-1 flex items-center gap-1 font-medium">
              <PlayerFlag handle={r.name} />
              {r.name}
            </div>
            <div className="flex items-center gap-2">
              <span className="flex w-14 shrink-0 justify-center">
                <Gun weapon="vandal" width={52} />
              </span>
              <Tip
                tip={`${r.name}: Vandal ${r.vandal.count} of ${r.vandal.total} rifle rounds (${percentOf(r.vandal)}%), Phantom ${r.phantom.count} of ${r.phantom.total} (${percentOf(r.phantom)}%)`}
              >
                <div
                  tabIndex={0}
                  className="flex h-4 min-w-0 flex-1 gap-0.5 overflow-hidden rounded-full bg-track"
                >
                  <span className="bg-chart-1" style={{ width: `${percentOf(r.vandal)}%` }} />
                  <span className="bg-chart-2" style={{ width: `${percentOf(r.phantom)}%` }} />
                </div>
              </Tip>
              <span className="flex w-14 shrink-0 justify-center">
                <Gun weapon="phantom" width={52} />
              </span>
            </div>
            <div className="mt-0.5 flex justify-between gap-3 px-16 text-label text-muted-foreground max-sm:px-0">
              <Share share={r.vandal} unit="rifle rounds" percent />
              <Share share={r.phantom} unit="rifle rounds" percent />
            </div>
          </li>
        ))}
      </ul>
    </Block>
  )
}

function PistolBlock({ players }: { players: Player[] }) {
  const rows = players.flatMap((p) => {
    const g = pistolOf(p)
    return g ? [{ name: p.name, g }] : []
  })
  if (rows.length === 0) return null
  return (
    <Block
      title="What do they take on pistol rounds?"
      sub="The pistol each player held most often in pistol rounds, out of the pistol rounds they played."
    >
      <ul className="space-y-2">
        {rows.map(({ name, g }) => (
          <li
            key={name}
            className="grid grid-cols-[minmax(0,6rem)_3.5rem_minmax(0,1fr)] items-center gap-3 max-sm:grid-cols-[minmax(0,5rem)_3rem_minmax(0,1fr)]"
          >
            <span className="flex min-w-0 items-center gap-1 truncate font-medium">
              <PlayerFlag handle={name} />
              {name}
            </span>
            <span className="flex justify-center">
              <Gun weapon={g.weapon} width={44} />
            </span>
            <span className="min-w-0">
              <span className="font-medium">{capitalise(g.weapon)}</span>{' '}
              <Share share={g.rounds} unit="pistol rounds" percent />
            </span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

function KillsBlock({ players }: { players: Player[] }) {
  const cols = killColumns(players)
  if (cols.length === 0) return null
  const share = (p: Player, w: string): ShareValue | undefined =>
    p.weapon_kills.find((k) => k.weapon === w)?.kills
  const top = Math.max(
    1,
    ...players.flatMap((p) =>
      cols.map((w) => share(p, w)).map((s) => (live(s) ? percentOf(s) : 0)),
    ),
  )
  return (
    <Block
      title="What do they kill with?"
      sub="Each player's kills by weapon, out of all their kills; the six weapons the team kills with most. Ability: kills by an ability or an ultimate."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Kills by player and weapon</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left text-label font-normal text-muted-foreground">
                Player
              </th>
              {cols.map((w) => (
                <th key={w} scope="col" className={cn('px-1 align-bottom')}>
                  <span className="flex min-h-8 flex-col items-center justify-end gap-0.5">
                    {hasWeaponImage(w) && <WeaponImage weapon={w} width={48} />}
                    <span className="text-caption text-muted-foreground">{capitalise(w)}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.name}>
                <th scope="row" className="pr-2 text-left font-medium">
                  <span className="inline-flex items-center gap-1">
                    <PlayerFlag handle={p.name} />
                    {p.name}
                  </span>
                </th>
                {cols.map((w) => {
                  const s = share(p, w)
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
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}

type TheirGunsProps = { team: string; window?: string; map?: string }

// What each player picks and kills with; the Operator holder detail is above.
export function TheirGuns({ team, window, map }: TheirGunsProps) {
  const p = ok(usePlayers(team, { window, map }).data)
  const players = p?.players.filter((x) => x.guns.length > 0 || x.weapon_kills.length > 0) ?? []
  if (players.length === 0) return null
  return (
    <section aria-labelledby="their-guns" className="mt-8">
      <h2 id="their-guns" className="text-section font-semibold">
        Their guns
      </h2>
      <Grid2>
        <RifleBlock players={players} />
        <PistolBlock players={players} />
      </Grid2>
      <div className="mt-(--g)">
        <KillsBlock players={players} />
      </div>
    </section>
  )
}
