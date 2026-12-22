import { describe, expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { killColumns, rifleSplit } from '@/components/operator/guns-data'
import { timingLine } from '@/components/operator/operator-data'
import type { OperatorTimingOut } from '@/api/generated'

const kills = (weapon: string, count: number) => ({ weapon, kills: { count, total: 100 } })
const player = (guns: Player['guns'], weapon_kills: Player['weapon_kills']) =>
  ({ name: 'a', guns, weapon_kills }) as Player

describe('rifleSplit', () => {
  it('counts a rifle he never held as zero over the same rounds', () => {
    const p = player([{ kind: 'rifle', weapon: 'vandal', rounds: { count: 30, total: 40 } }], [])
    expect(rifleSplit(p)).toEqual({
      vandal: { count: 30, total: 40 },
      phantom: { count: 0, total: 40 },
    })
  })
  it('is empty without a rifle round', () => {
    expect(rifleSplit(player([], []))).toBeUndefined()
  })
})

it('names the weapons the team kills with most, six at most', () => {
  const p = player(
    [],
    ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((w, i) => kills(w, 10 - i)),
  )
  expect(killColumns([p])).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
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
      'Their Operator holds forward in 16 of 20 defence rounds (80%) between 0 and 20 s.',
    )
    expect(l?.rest).toBe(
      'From 20 to 40 s: 2 of 20 defence rounds (10%). Most often at A Main. mitch is their Operator player.',
    )
  })
  it('counts the other way round for one who stays back', () => {
    const l = timingLine(t(part(5, 20), part(8, 10)), 'mitch', 'Operator')
    expect(l?.lead).toContain('stays back in 15 of 20 defence rounds (75%)')
    expect(l?.rest).toBe(
      'From 20 to 40 s: 2 of 10 defence rounds (20%). mitch is their Operator player.',
    )
  })
  it('says nothing with too few rounds, and names no holder without one', () => {
    expect(timingLine(t(part(3, 5)), 'mitch', 'Operator')).toBeUndefined()
    expect(timingLine(t(part(16, 20)), null, 'Operator')?.rest).toBe('')
  })
})
