import { expect, it } from 'vitest'
import type { GunWin } from '@/api/generated'
import { boardOf } from '@/components/operator/guns/gun-board'

const gun = (weapon: string, buy: string, count: number) =>
  ({ weapon, buy, held: { count, total: 100 } }) as GunWin

it('lists the guns of one buy, most held first', () => {
  const rows = [gun('odin', 'full', 2), gun('vandal', 'full', 40), gun('ghost', 'pistol', 60)]
  expect(boardOf(rows, 'full').map((g) => g.weapon)).toEqual(['vandal', 'odin'])
  expect(boardOf(rows, 'pistol').map((g) => g.weapon)).toEqual(['ghost'])
})
