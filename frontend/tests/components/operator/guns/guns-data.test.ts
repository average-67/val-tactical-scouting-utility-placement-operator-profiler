import { describe, expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { chosenFirst, playerGuns } from '@/components/operator/guns/guns-data'
import { timingLine } from '@/components/operator/operator-data'
import type { OperatorTimingOut } from '@/api/generated'

const kills = (weapon: string, count: number) => ({ weapon, kills: { count, total: 100 } })
const player = (guns: Player['guns'], weapon_kills: Player['weapon_kills']) =>
  ({ name: 'a', guns, weapon_kills }) as Player

it("lists a player's guns by kills, without abilities, and their pistols apart", () => {
  const p = player(
    [
      { kind: 'rifle', weapon: 'vandal', rounds: { count: 30, total: 40 } },
      { kind: 'pistol', weapon: 'ghost', rounds: { count: 9, total: 12 } },
    ],
    [kills('ability', 20), kills('phantom', 10), kills('vandal', 40), kills('ares', 0)],
  )
  expect(playerGuns(p, 'full').map((g) => g.weapon)).toEqual(['vandal', 'phantom'])
  expect(playerGuns(p, 'pistol')).toEqual([{ weapon: 'ghost', share: { count: 9, total: 12 } }])
})

it('puts the chosen gun first and keeps the order of the others', () => {
  const guns = ['vandal', 'phantom', 'marshal'].map((weapon) => ({ weapon }))
  const order = (chosen?: string) => chosenFirst(guns, chosen).map((g) => g.weapon)
  expect(order('marshal')).toEqual(['marshal', 'vandal', 'phantom'])
  expect(order()).toEqual(['vandal', 'phantom', 'marshal'])
})

describe('timingLine', () => {
  const part = (count: number, total: number, callout?: string) => ({
    rate: { count, total },
    cells: callout ? [{ callout, cell: 1, rounds: { count: 4, total: 50 } }] : [],
  })
  const t = (...windows: ReturnType<typeof part>[]) => ({ windows }) as unknown as OperatorTimingOut
  it('says how often the holder is forward early, then later, of the rounds with the gun', () => {
    const l = timingLine(t(part(16, 20, 'A Main'), part(2, 20)), 'mitch', 'Operator')
    expect(l?.lead).toBe(
      'Their Operator holds forward in 80% (16/20 rounds) of defence rounds with it, 0 to 20\u00a0s.',
    )
    expect(l?.rest).toBe(
      '20 to 40\u00a0s: 10% (2/20 rounds). Most often at A Main. mitch is their Operator player.',
    )
  })
  it('counts the other way round for one who stays back', () => {
    const l = timingLine(t(part(5, 20), part(8, 10)), 'mitch', 'Operator')
    expect(l?.lead).toContain('stays back in 75% (15/20 rounds) of defence rounds with it')
    expect(l?.rest).toBe('20 to 40\u00a0s: 20% (2/10 rounds). mitch is their Operator player.')
  })
  it('says nothing with too few rounds, and names no holder without one', () => {
    expect(timingLine(t(part(3, 5)), 'mitch', 'Operator')).toBeUndefined()
    expect(timingLine(t(part(16, 20)), null, 'Operator')?.rest).toBe('')
  })
})
