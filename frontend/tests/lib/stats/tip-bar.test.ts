import { expect, it } from 'vitest'
import { sideCard, type Fought } from '@/components/players/fights-data'
import { tipText } from '@/lib/stats/tip'
import { oneBar } from '@/lib/stats/tip-bar'

const share = (count: number, total: number) => ({ count, total })

it('draws one bar of a share, and none when nothing was counted', () => {
  const card = { title: 'Smokes' }
  expect(oneBar(card, share(1, 4)).chart).toEqual({ kind: 'bars', bars: [{ part: 25 }] })
  expect(oneBar(card, share(0, 0))).toBe(card)
})

it('puts a share of a player beside its attack and defence parts', () => {
  const p = {
    fights: { kast: share(30, 40) },
    sides: [
      { side: 'attacker', fights: { kast: share(18, 20) } },
      { side: 'defender', fights: { kast: share(12, 20) } },
    ],
  } as unknown as Fought
  expect(tipText(sideCard('OXY', (f) => f.kast, p, { sub: 'KAST' }))).toBe(
    'OXY\nKAST\n75%, 30/40 rounds\nAttack: 90%, 18/20 rounds\nDefence: 60%, 12/20 rounds',
  )
})
