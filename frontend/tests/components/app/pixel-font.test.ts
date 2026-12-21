import { expect, it } from 'vitest'
import { cells } from '@/lib/app/pixel-font'

it('lays out 5×7 letters with one blank column between them', () => {
  const { lit, off, cols } = cells('VT')
  expect(cols).toBe(11)
  expect(lit).toContainEqual([0, 0])
  expect(lit).toContainEqual([8, 6])
  expect(off).toContainEqual([5, 3])
  expect(lit.length + off.length).toBe(2 * 6 * 7)
})
