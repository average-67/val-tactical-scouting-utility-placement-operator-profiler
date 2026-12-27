import { expect, it } from 'vitest'
import { type Feature, feature, FEATURES } from '@/lib/app/features'
import { drawn, DEFAULT, HATS, type Hat, LOOKS, outfit } from '@/lib/app/hats'
import { type Drawn, thing, THINGS } from '@/lib/app/things'
import { snowman } from '@/lib/app/winter-art'

const WIDE = snowman('left')[0].length

it('every hat fits the snowman and stands on his head', () => {
  for (const shape of Object.keys(HATS) as Hat[0][]) {
    const { rows, rise } = drawn([shape, '#000000', '#ffffff'])
    expect(
      rows.every((r) => r.length === WIDE && /^[abcw.]+$/.test(r)),
      shape,
    ).toBe(true)
    expect(rise, shape).toBeGreaterThan(0)
  }
})

it('every thing has known inks and is gripped inside its picture', () => {
  for (const shape of Object.keys(THINGS) as (keyof typeof THINGS)[]) {
    const { art }: Drawn = THINGS[shape]
    expect(
      art.every((p) => /^[ahbcwsktg] M[\d\s.,a-zA-Z-]+$/.test(p)),
      shape,
    ).toBe(true)
    const { src, at, cells } = thing([shape, '#123456', '#ffffff'])
    expect(decodeURIComponent(src), shape).not.toMatch(/undefined|NaN/)
    expect(
      at.every((share) => share > 0 && share < 1),
      shape,
    ).toBe(true)
    expect(cells, shape).toBeLessThanOrEqual(30) // no wider than he is with his arms
  }
})

it('every feature is even, and one on his face turns with his eyes', () => {
  for (const name of Object.keys(FEATURES) as Feature[]) {
    const { rows } = feature(name, 'ahead')
    expect(
      rows.every((r) => r.length === rows[0].length && /^[abchkwstg.]+$/.test(r)),
      name,
    ).toBe(true)
  }
  expect(feature('glow', 'left').x).toBeLessThan(feature('glow', 'right').x)
  expect(feature('cape', 'left')).toEqual(feature('cape', 'right'))
})

it('a mask covers his nose', () => {
  expect(snowman('left').join('')).toContain('o')
  expect(snowman('left', true).join('')).not.toContain('o')
  expect(snowman('left', true).every((r) => r.length === WIDE)).toBe(true)
})

it('with nothing picked he comes in one of the looks', () => {
  expect(LOOKS.map((look) => outfit(look))).toContainEqual(DEFAULT)
})
