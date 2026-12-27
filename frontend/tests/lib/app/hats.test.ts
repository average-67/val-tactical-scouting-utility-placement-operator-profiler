import { expect, it } from 'vitest'
import { drawn, HATS, type Hat, outfit, seasonal, spare } from '@/lib/app/hats'
import { thing, THINGS } from '@/lib/app/things'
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

it('every thing is even, and his hand is on it', () => {
  for (const shape of Object.keys(THINGS) as (keyof typeof THINGS)[]) {
    const { rows, at, fills } = thing([shape, '#000000', '#ffffff'])
    const known = [...Object.keys(fills), '.']
    expect(
      rows.every((r) => r.length === rows[0].length && [...r].every((c) => known.includes(c))),
      shape,
    ).toBe(true)
    expect(rows[at[1]]?.[at[0]], shape).toBeDefined()
  }
})

it('wears red in December over what the page gives him, and has no end of spare outfits', () => {
  const own = outfit(['cap', 'flag', '#111111', '#222222'])
  expect(seasonal(own, 11)).toEqual({ ...own, hat: ['santa', '#d9434e', '#f3f7fa'] })
  expect(seasonal(own, 0)).toBe(own)
  expect(spare(0)).toEqual(spare(8))
  expect(spare(1)).not.toEqual(spare(2))
})
