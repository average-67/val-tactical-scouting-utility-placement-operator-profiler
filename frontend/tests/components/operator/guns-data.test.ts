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
  const cell = (callout: string, count: number, total = 20) => ({
    callout,
    cell: 1,
    rounds: { count, total },
  })
  const t = (a: ReturnType<typeof cell>[], b: ReturnType<typeof cell>[]) =>
    ({ windows: [{ cells: a }, { cells: b }] }) as unknown as OperatorTimingOut
  it('says the 20 to 40 s share of the same place', () => {
    const l = timingLine(t([cell('A Main', 16)], [cell('A Main', 2)]), 'mitch', 'Operator')
    expect(l?.lead).toBe(
      'mitch, their main Operator player, holds A Main in 16 of 20 defence rounds (80%) between 0 and 20 s.',
    )
    expect(l?.rest).toBe('Between 20 and 40 s: 10% there, 2 of 20 defence rounds.')
  })
  it('says nothing without a holder or a solid place', () => {
    expect(timingLine(t([cell('A Main', 3, 5)], []), 'mitch', 'Operator')).toBeUndefined()
    expect(timingLine(t([cell('A Main', 16)], []), null, 'Operator')).toBeUndefined()
  })
})
