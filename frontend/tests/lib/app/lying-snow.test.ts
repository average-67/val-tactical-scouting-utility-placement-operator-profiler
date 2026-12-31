import { expect, it } from 'vitest'
import { lyingSnow, pileOf, snowGround } from '@/lib/app/winter/lying-snow'

it('lies on the edge without a gap and thins out at its end', () => {
  const rows = lyingSnow(58, 5)
  const high = (x: number) => rows.filter((row) => row[x] !== '.').length
  expect(rows.every((row) => row.length === 58)).toBe(true)
  expect(rows[3]).not.toContain('.')
  expect(high(57)).toBe(1)
  expect(Math.max(...rows[0].split('').map((_, x) => high(x)))).toBeGreaterThan(3)
})

it('repeats the ground without a step', () => {
  const rows = snowGround(240, 10)
  const top = (x: number) => rows.findIndex((row) => row[x] !== '.')
  expect(Math.abs(top(0) - top(239))).toBeLessThanOrEqual(1)
})

it('puts snow on some tiles, always the same ones', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  expect(ids.map(pileOf).filter(Boolean)).toHaveLength(3)
  expect(pileOf('start')).toBe(pileOf('start'))
})
