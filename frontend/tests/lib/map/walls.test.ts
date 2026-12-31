import { expect, it } from 'vitest'
import { floorOf, sightLength, standPoint } from '@/lib/map/walls'

const SIZE = 100
const GREY = [128, 128, 128, 255]
const WHITE = [255, 255, 255, 255]
const CLEAR = [0, 0, 0, 0]

const floor = floorOf(
  SIZE,
  new Uint8ClampedArray(
    Array.from({ length: SIZE * SIZE }, (_, i) => {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
      return x >= 90 ? CLEAR : x === 60 && y < 50 ? WHITE : GREY
    }).flat(),
  ),
)

it('stops at a wall line, at the edge of the map and at the reach of the gun', () => {
  expect(sightLength(floor, { u: 0.2, v: 0.2 }, 0, 1)).toBeCloseTo(0.4, 1)
  expect(sightLength(floor, { u: 0.2, v: 0.8 }, 0, 1)).toBeCloseTo(0.7, 1)
  expect(sightLength(floor, { u: 0.2, v: 0.8 }, 0, 0.15)).toBe(0.15)
})

it('stands where the line of fire is open when the middle of the cell is not', () => {
  const at = standPoint(floor, { u: 0.4, v: 0.48 }, { size: 0.1, deg: 0, reach: 0.4 })
  expect(at.v).toBeGreaterThanOrEqual(0.5)
  expect(standPoint(floor, { u: 0.4, v: 0.8 }, { size: 0.1, deg: 0, reach: 0.4 }).v).toBeCloseTo(
    0.8,
  )
})
