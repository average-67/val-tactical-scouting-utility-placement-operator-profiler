import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Side, useMapsFights, useMapsOperator, Weapon } from '@/api/generated'
import { LAYERED } from '@/lib/game/weapons'
import { ok } from '@/lib/query/api'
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
const layeredGun = (gun: string) => LAYERED.find((w) => w === gun)
const FEW = 10
export const shown = (k: GunUse) => k.kills >= FEW || layeredGun(k.gun) !== undefined
type GunMapInput = {
  team: string
  map: string
  window?: string
  against?: string
  side?: Side
  weapon: Weapon
  thin: boolean
}

export function useGunMap({ team, map, window, against, side, weapon, thin }: GunMapInput) {
  const navigate = useNavigate()
  const [other, setOther] = useState<string>()
  const [asked, setView] = useState<View>()
  const on = <T extends { side: Side }>(x: T) => !side || x.side === side
  const fq = useMapsFights(team, { map, window, opponent: against })
  const fights = ok(fq.data)
  const cells = fights?.cells ?? []
  const kills = gunKills(cells)
  const kept = other === ALL || kills.some((k) => k.gun === other && shown(k)) ? other : undefined
  const gun = kept ?? (thin ? (kills[0]?.gun ?? ALL) : weapon)
  const layered = layeredGun(gun)
  const tq = useMapsOperator(
    team,
    { map, window, weapon: layered ?? weapon, opponent: against },
    { query: { enabled: !!layered } },
  )
  const timing = ok(tq.data)
  const pick = (g: string) => {
    setOther(g)
    setView(undefined)
    const held = Object.values(Weapon).find((w) => w === g)
    if (held)
      void navigate({
        to: '.',
        replace: true,
        search: (x) => ({ ...x, weapon: held === Weapon.operator ? undefined : held }),
      })
  }
  const lines = (fights?.sight_lines ?? []).filter((l) => l.weapon === gun && on(l))
  const views = [...(lines.length ? [AIM] : []), ...(layered ? HOLD : []), ...FIGHTS]
  const view = views.find(([v]) => v === asked)?.[0] ?? views[0][0]
  const source = view === View.hold || view === View.heat ? tq : fq
  return { gun, pick, kills, fights, timing, lines, views, view, setView, source, on }
}
