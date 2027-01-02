import { useNavigate } from '@tanstack/react-router'
import {
  Gun,
  Side,
  useMapsFights,
  useMapsOperator,
  useMapsPositions,
  useOperator,
  Weapon,
} from '@/api/generated'
import { useChoice } from '@/hooks/address/use-pick'
import { usePageSearch } from '@/hooks/data/use-teams'
import { GUNS } from '@/lib/game/weapons/guns'
import { hasWeaponImage } from '@/lib/game/val-assets'
import { LAYERED, MIN_HELD } from '@/lib/game/weapons/weapons'
import { ok } from '@/lib/query/api'
import { splitCsv } from '@/lib/text/format'
import { gunKills, type GunUse } from '@/components/operator/fights-data'

export const ALL = 'all'
export const View = {
  stand: 'stand',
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
const STAND: readonly [View, string] = [View.stand, 'Where they stand']
export const FEW = 10
const heldGun = (gun?: string) => Object.values(Weapon).find((w) => w === gun)
export const layeredGun = (gun?: string) => LAYERED.find((w) => w === gun)
export const shown = (k: GunUse) => k.kills >= FEW || layeredGun(k.gun) !== undefined

function gunOnMap(weapon: string | undefined, kills: GunUse[], fought: boolean, rare: boolean) {
  const known =
    weapon === ALL ||
    heldGun(weapon) !== undefined ||
    (fought ? kills.some((k) => k.gun === weapon && shown(k)) : GUNS[weapon ?? ''])
  const main = rare ? kills.find((k) => k.kills >= FEW && !heldGun(k.gun))?.gun : undefined
  return (known && weapon) || main || Weapon.operator
}

const gunOfAll = (weapon?: string) => (weapon && hasWeaponImage(weapon) ? weapon : Weapon.operator)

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
  const gun = map ? gunOnMap(weapon, kills, !!fights, thin && !agent && !player) : gunOfAll(weapon)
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
  const layered = layeredGun(g.gun)
  const tq = useMapsOperator(
    team,
    { map, window, weapon: layered ?? Weapon.operator, opponent: against },
    { query: { enabled: !!layered } },
  )
  const timing = ok(tq.data)
  const carried = Object.values(Gun).find((w) => w === g.gun)
  const placed = !!carried || g.gun === ALL
  const pq = useMapsPositions(
    team,
    { map, window, weapon: carried, opponent: against, side },
    { query: { enabled: placed } },
  )
  const lines = (g.fights?.sight_lines ?? []).filter(
    (l) => l.weapon === g.gun && (!side || l.side === side),
  )
  const views = [...(placed ? [STAND] : []), ...(lines.length ? [AIM] : []), ...FIGHTS]
  const [view, setView] = useChoice('show', views)
  const source = view === View.stand ? pq : g.fq
  return { timing, stood: ok(pq.data), lines, views, view, setView, source }
}
