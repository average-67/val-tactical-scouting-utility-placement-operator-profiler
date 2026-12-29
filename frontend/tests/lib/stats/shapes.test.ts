import { expect, it } from 'vitest'
import {
  fraction,
  GREY_UNDER,
  isFaded,
  isSmall,
  numberOf,
  pct,
  percentText,
  rateText,
  shareText,
  xOfN,
} from '@/lib/stats/shapes'

const s = (count: number, total: number) => ({ count, total })

it('prints x of n, with a comma over 999', () => {
  expect(xOfN(s(12, 20), 'rounds')).toBe('12/20 rounds')
  expect(xOfN(s(0, 1), 'attack rounds')).toBe('0/1 attack round')
  expect(xOfN(s(1, 1), 'series')).toBe('1/1 series')
  expect(xOfN(s(1, 1), 'games won')).toBe('1/1 game won')
  expect(fraction(s(434, 1309))).toBe('434/1,309')
  expect(shareText(s(2982, 5842), 'picks')).toBe('51% (2,982/5,842 picks)')
  expect(fraction(s(0, 0))).toBe('—')
  expect(xOfN(s(0, 0), 'rounds')).toBe('no rounds')
})

it('never rounds something that happened down to zero', () => {
  expect(percentText(s(2, 486))).toBe('<1%')
  expect(percentText(s(0, 486))).toBe('0%')
  expect(percentText(s(0, 0))).toBe('—')
})

it('flags a small sample', () => {
  expect(isSmall(s(1, GREY_UNDER - 1))).toBe(true)
  expect(isSmall(s(1, GREY_UNDER))).toBe(false)
  expect(pct(s(1, 0))).toBe(0)
})

it('writes a rate under 8 cases as its count, and says so', () => {
  expect(rateText(s(4, 8))).toBe('50%')
  expect(rateText(s(4, 6))).toBe('4/6')
  expect(rateText(s(0, 0))).toBe('—')
  expect(numberOf(s(4, 6), 'meetings')).toEqual({ value: '4/6', sample: 'meetings', few: true })
  expect(numberOf(s(0, 0), 'meetings')).toEqual({ value: '—', sample: 'no meetings', few: true })
  expect(numberOf(s(4, 8), 'meetings')).toEqual({ value: '50%', sample: '4/8 meetings' })
})

it('fades only a mark that can be seen', () => {
  expect(isFaded(s(1, GREY_UNDER - 1))).toBe(true)
  expect(isFaded(s(0, GREY_UNDER - 1))).toBe(false)
  expect(isFaded(s(1, GREY_UNDER))).toBe(false)
})
