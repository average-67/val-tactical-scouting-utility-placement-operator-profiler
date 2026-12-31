import { Weapon } from '@/api/generated'

export const WEAPONS: Weapon[] = [
  Weapon.operator,
  Weapon.outlaw,
  Weapon.odin,
  Weapon.judge,
  Weapon.marshal,
]
export const LAYERED: Weapon[] = [Weapon.operator, Weapon.outlaw, Weapon.judge]
export const MIN_HELD = 8
