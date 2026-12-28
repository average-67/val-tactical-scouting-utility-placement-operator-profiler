import { expect, it } from 'vitest'
import { type Feature, feature, FEATURES } from '@/lib/app/features'
import { drawn, DEFAULT, HATS, type Hat, LOOKS, other, outfit } from '@/lib/app/hats'
import { type Drawn, thing, THINGS } from '@/lib/app/things'
import {
  COOL_PENGUIN,
  PENGUIN,
  PINE,
  RAIN_PENGUIN,
  SNOW,
  snowman,
  YOUNG_PINE,
} from '@/lib/app/winter-art'

const WIDE = snowman('left', 'trench')[0].length + 4 // two cells more on each side of him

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

it('every feature is even, and one on his face turns with his eyes', () => {
  for (const name of Object.keys(FEATURES) as Feature[]) {
    const { rows } = feature(name, 'ahead')
    expect(
      rows.every((r) => r.length === rows[0].length && /^[abchjlikvwstg.]+$/.test(r)),
      name,
    ).toBe(true)
  }
  expect(feature('glow', 'left').x).toBeLessThan(feature('glow', 'right').x)
  expect(feature('cape', 'left')).toEqual(feature('cape', 'right'))
})

it('every figure is even and every ink in it is known', () => {
  const figures = {
    left: snowman('left', 'trench'),
    ahead: snowman('ahead', 'vinyl'),
    right: snowman('right', 'fur'),
    vest: snowman('left', 'vest'),
    RAIN_PENGUIN,
    PENGUIN,
    COOL_PENGUIN,
    PINE,
    YOUNG_PINE,
  }
  const known = new Set([...Object.keys(SNOW), ...'.abeluxyz']) // and the colours of what is worn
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

it('with nothing picked the two snowmen come in two of the looks', () => {
  const looks = LOOKS.map((look) => outfit(look))
  expect(looks).toContainEqual(DEFAULT)
  expect(looks).toContainEqual(other(0))
  expect(other(0)).not.toEqual(DEFAULT)
  expect(other(1)).not.toEqual(other(0)) // another one with every click
})

it('what he holds decides the cut of his coat, unless his hair is loud', () => {
  const cut = (hat: Hat[0], held: keyof typeof THINGS) =>
    outfit([hat, held, '#123456', '#ffffff']).cut
  expect(cut('brim', 'rifle')).toBe('trench')
  expect(cut('cap', 'axe')).toBe('vest')
  expect(cut('wizard', 'orb')).toBe('fur')
  expect(cut('mohawk', 'rifle')).toBe('vinyl')
})
