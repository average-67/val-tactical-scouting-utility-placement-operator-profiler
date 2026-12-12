import { expect, it } from 'vitest'
import { type Mark, under } from './numbers'

it('finds the pointer inside the 7 x 5 pixel box of a mark only', () => {
  const m: Mark = { x: 100, y: 50, pixel: 4, speed: 10, alpha: 0.1, brand: false }
  expect(under(m, 100, 50)).toBe(true)
  expect(under(m, 127.9, 69.9)).toBe(true)
  expect(under(m, 128, 60)).toBe(false)
  expect(under(m, 110, 70)).toBe(false)
  expect(under(m, 99, 60)).toBe(false)
})
