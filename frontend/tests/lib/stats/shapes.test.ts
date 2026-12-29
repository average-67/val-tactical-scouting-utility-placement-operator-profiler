import { expect, it } from 'vitest'
import {
  fraction,
  GREY_UNDER,
  isSmall,
  pct,
  percentText,
  shareText,
  xOfN,
} from '@/lib/stats/shapes'

const s = (count: number, total: number) => ({ count, total })

it('prints x of n, with a comma over 999', () => {
  expect(xOfN(s(12, 20), 'rounds')).toBe('12/20 rounds')
  expect(fraction(s(434, 1309))).toBe('434/1,309')
  expect(shareText(s(2982, 5842), 'picks')).toBe('51% (2,982/5,842 picks)')
})

it('never rounds something that happened down to zero', () => {
  expect(percentText(s(2, 486))).toBe('<1%')
  expect(percentText(s(0, 486))).toBe('0%')
  expect(percentText(s(0, 0))).toBe('–')
})

it('flags a small sample', () => {
  expect(isSmall(s(1, GREY_UNDER - 1))).toBe(true)
  expect(isSmall(s(1, GREY_UNDER))).toBe(false)
  expect(pct(s(1, 0))).toBe(0)
})
