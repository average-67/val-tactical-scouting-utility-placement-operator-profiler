import { useNavigate } from '@tanstack/react-router'
import { Side, useMapsFights, useMapsOperator, useOperator, Weapon } from '@/api/generated'
import { useChoice } from '@/hooks/use-pick'
import { usePageSearch } from '@/hooks/use-teams'
import { GUNS } from '@/lib/game/guns'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { LAYERED, MIN_HELD } from '@/lib/game/weapons'
import { ok } from '@/lib/query/api'
import { splitCsv } from '@/lib/text/format'
import { gunKills, type GunUse } from './fights-data'

export const ALL = 'all'
export const View = {
  hold: 'hold',
  heat: 'heat',
  aim: 'aim',
  kill: 'kill',
  death: 'death',
} as const
export type View = (typeof View)[keyof typeof View]

const FIGHTS: readonly (readonly [View, string])[] = [
  [View.kill, 'Kills from'],
  [View.death, 'Died at'],
]
const AIM: readonly [View, string] = [View.aim, 'Where they aim']
const HOLD: readonly [View, string][] = [
  [View.hold, 'Where they wait'],
  [View.heat, 'Time spent'],
]
export const FEW = 10
const heldGun = (gun?: string) => Object.values(Weapon).find((w) => w === gun)
export const layeredGun = (gun?: string) => LAYERED.find((w) => w === gun)
export const shown = (k: GunUse) => k.kills >= FEW || layeredGun(k.gun) !== undefined

/** The gun the whole page is about: the picked one, or the Operator, or their main gun on a map without one. */
export function useGun(team: string) {
  const { window, map, against, agent, player, weapon } = usePageSearch()
  const navigate = useNavigate()
  const layered = layeredGun(weapon ?? Weapon.operator)
  const onePlayer = layered && splitCsv(player)[0]
  const q = useOperator(team, {
    window,
    map,
    weapon: heldGun(weapon) ?? Weapon.operator,
    opponent: against,
    agent: layered && !onePlayer ? splitCsv(agent)[0] : undefined,
    player: onePlayer,
  })
  const o = ok(q.data)
  const fq = useMapsFights(
    team,
    { map: map ?? '', window, opponent: against },
    { query: { enabled: !!map } },
  )
  const fights = map ? ok(fq.data) : undefined
  const kills = gunKills(fights?.cells ?? [])
  const thin = !!o && o.hold.attacker.count + o.hold.defender.count < MIN_HELD
  const known =
    weapon === ALL ||
    heldGun(weapon) !== undefined || // a rare one says so, and is never shown as the Operator
    (fights ? kills.some((k) => k.gun === weapon && shown(k)) : GUNS[weapon ?? ''])
  const main = kills.find((k) => k.kills >= FEW && !heldGun(k.gun))?.gun
  const gun = map
    ? (known && weapon) || (thin && !agent && !player && main) || Weapon.operator
    : weapon && hasWeaponImage(weapon)
      ? weapon
      : Weapon.operator
  const missing = !!weapon && weapon !== ALL && weapon !== gun
  const pick = (g: string) =>
    navigate({
      to: '.',
      replace: true,
      search: (x) => ({
        ...x,
        weapon: g,
        ...(layeredGun(g) ? {} : { agent: undefined, player: undefined }),
      }),
    })
  return { gun, held: heldGun(gun), missing, asked: weapon, pick, q, o, thin, fq, fights, kills }
}
export type PickedGun = ReturnType<typeof useGun>

type GunMapInput = {
  g: PickedGun
  team: string
  map: string
  window?: string
  against?: string
  side?: Side
}

export function useGunMap({ g, team, map, window, against, side }: GunMapInput) {
  const on = <T extends { side: Side }>(x: T) => !side || x.side === side
  const layered = layeredGun(g.gun)
  const tq = useMapsOperator(
    team,
    { map, window, weapon: layered ?? Weapon.operator, opponent: against },
    { query: { enabled: !!layered } },
  )
  const timing = ok(tq.data)
  const lines = (g.fights?.sight_lines ?? []).filter((l) => l.weapon === g.gun && on(l))
  const views = [...(lines.length ? [AIM] : []), ...(layered ? HOLD : []), ...FIGHTS]
  const [view, setView] = useChoice('show', views)
  const source = view === View.hold || view === View.heat ? tq : g.fq
  return { timing, lines, views, view, setView, source, on }
}
