import { expect, it } from 'vitest'
import { drawn, HATS, type Hat } from '@/lib/app/hats'
import { type Drawn, thing, THINGS } from '@/lib/app/things'
import {
  COOL_PENGUIN,
  GIFTS,
  PENGUIN,
  PINE,
  SNOW,
  snowman,
  STAR,
  YOUNG_PINE,
} from '@/lib/app/winter-art'

const WIDE = snowman('left')[0].length + 4 // two cells more on each side of him

it('every hat fits the snowman and stands on his head', () => {
  for (const shape of Object.keys(HATS) as Hat[0][]) {
    const { rows, rise } = drawn([shape, '#000000', '#ffffff'])
    expect(
      rows.every((r) => r.length === WIDE && /^[abcdlwsg.]+$/.test(r)),
      shape,
    ).toBe(true)
    expect(rise, shape).toBeGreaterThanOrEqual(1)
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

it('every figure is even and every ink in it is known', () => {
  const figures = {
    left: snowman('left'),
    ahead: snowman('ahead'),
    right: snowman('right'),
    STAR,
    GIFTS,
    PENGUIN,
    COOL_PENGUIN,
    PINE,
    YOUNG_PINE,
  }
  const known = new Set([...Object.keys(SNOW), ...'.abuxyz']) // and the colours of what is worn
  for (const [name, rows] of Object.entries(figures)) {
    expect(
      rows.every((r) => r.length === rows[0].length),
      name,
    ).toBe(true)
    expect(
      [...rows.join('')].filter((ink) => !known.has(ink)),
      name,
    ).toEqual([])
  }
})
