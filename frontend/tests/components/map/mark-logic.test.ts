import { describe, expect, it } from 'vitest'
import { markLabel, nextIndex } from '@/components/map/mark-logic'
import type { MapPoint } from '@/components/map/use-map-view'

const point = (extra: Partial<MapPoint> = {}): MapPoint => ({
  id: 'a',
  u: 0,
  v: 0,
  weight: 1,
  label: 'A site',
  ...extra,
})

describe('nextIndex', () => {
  it('moves forward on ArrowRight and ArrowDown', () => {
    expect(nextIndex('ArrowRight', 1, 4)).toBe(2)
    expect(nextIndex('ArrowDown', 1, 4)).toBe(2)
  })
  it('moves back on ArrowLeft and ArrowUp', () => {
    expect(nextIndex('ArrowLeft', 2, 4)).toBe(1)
    expect(nextIndex('ArrowUp', 2, 4)).toBe(1)
  })
  it('jumps to the ends with Home and End', () => {
    expect(nextIndex('Home', 2, 4)).toBe(0)
    expect(nextIndex('End', 1, 4)).toBe(3)
  })
  it('stays put at the edges and on other keys', () => {
    expect(nextIndex('ArrowLeft', 0, 4)).toBeUndefined()
    expect(nextIndex('ArrowRight', 3, 4)).toBeUndefined()
    expect(nextIndex('Home', 0, 4)).toBeUndefined()
    expect(nextIndex('End', 3, 4)).toBeUndefined()
    expect(nextIndex('a', 1, 4)).toBeUndefined()
    expect(nextIndex('End', 0, 0)).toBeUndefined()
  })
})

describe('markLabel', () => {
  it('is the label alone for a bare point', () => {
    expect(markLabel(point(), 'rounds')).toBe('A site')
  })
  it('adds the side and the rate', () => {
    const p = point({
      side: 'attacker',
      rate: { count: 3, total: 8 },
    })
    expect(markLabel(p, 'rounds')).toBe('A site, attack, 3 of 8 rounds')
  })
})
