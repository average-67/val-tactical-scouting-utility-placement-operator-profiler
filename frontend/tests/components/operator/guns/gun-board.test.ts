import { expect, it } from 'vitest'
import type { GunWin } from '@/api/generated'
import { boardOf } from '@/components/operator/guns/gun-board'
import { usualBuy } from '@/components/operator/guns/guns-data'

const gun = (weapon: string, buy: string, count: number) =>
  ({ weapon, buy, held: { count, total: 100 } }) as GunWin

it('lists the guns of one buy, most held first', () => {
  const rows = [gun('odin', 'full', 2), gun('vandal', 'full', 40), gun('ghost', 'pistol', 60)]
  expect(boardOf(rows, 'full').map((g) => g.weapon)).toEqual(['vandal', 'odin'])
  expect(boardOf(rows, 'pistol').map((g) => g.weapon)).toEqual(['ghost'])
})

it('keeps the chosen gun on the board when it ranks below the cut', () => {
  const rows = Array.from({ length: 9 }, (_, i) => gun(`gun${i}`, 'full', 90 - i))
  expect(boardOf(rows, 'full', 'gun8').map((g) => g.weapon)).toEqual([
    'gun8',
    'gun0',
    'gun1',
    'gun2',
    'gun3',
    'gun4',
    'gun5',
    'gun6',
  ])
})

it('starts on the buy where the team holds the chosen gun most', () => {
  const rows = [gun('frenzy', 'half', 9), gun('frenzy', 'full', 2), gun('vandal', 'full', 40)]
  expect(usualBuy(rows, [], 'frenzy')).toBe('half')
  expect(usualBuy(rows, [], 'odin')).toBe('full')
  expect(usualBuy(rows, [], 'frenzy', true)).toBe('full')
})
