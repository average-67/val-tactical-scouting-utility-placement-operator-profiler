import { BuyKind } from '@/api/generated'
import type { GunWin, Player } from '@/api/generated'

export const KINDS = [
  [BuyKind.full, 'Full buys'],
  [BuyKind.half, 'Force buys'],
  [BuyKind.pistol, 'Pistol rounds'],
] as const

export const gunsOfBuy = (rows: GunWin[], buy: BuyKind) =>
  rows
    .filter((g) => g.buy === buy && g.held.count > 0)
    .toSorted((a, b) => b.held.count - a.held.count || a.weapon.localeCompare(b.weapon))

export const playerGuns = (p: Player, buy: BuyKind) =>
  (buy === BuyKind.pistol
    ? p.guns
        .filter((g) => g.kind === 'pistol')
        .map(({ weapon, rounds }) => ({ weapon, share: rounds }))
    : p.weapon_kills
        .filter((k) => k.weapon !== 'ability')
        .map(({ weapon, kills }) => ({ weapon, share: kills }))
  )
    .filter((g) => g.share.count > 0)
    .toSorted((a, b) => b.share.count - a.share.count || a.weapon.localeCompare(b.weapon))

export const chosenFirst = <T extends { weapon: string }>(guns: T[], chosen?: string) =>
  guns.toSorted((a, b) => Number(b.weapon === chosen) - Number(a.weapon === chosen))
