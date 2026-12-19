import { describe, expect, it } from 'vitest'
import { markLabel, markTabIndex, nextIndex, showBadge } from '@/components/map/mark-logic'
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
    expect(markLabel(point(), 'dots', 20)).toBe('A site')
  })
  it('adds the side and the rate', () => {
    const p = point({
      side: 'attacker',
      rate: { x: 3, n: 8, unit: 'rounds', hidden: false, low: 0, high: 1, thin: false },
    })
    expect(markLabel(p, 'dots', 20)).toBe('A site, attack, 3 of 8 rounds')
  })
  it('leads with the badge only when it is drawn', () => {
    expect(markLabel(point({ badge: 2 }), 'dots', 18)).toBe('2. A site')
    expect(markLabel(point({ badge: 2 }), 'dots', 17)).toBe('A site')
    expect(markLabel(point({ badge: 2 }), 'icons', 30)).toBe('A site')
  })
})

describe('showBadge and markTabIndex', () => {
  it('shows the badge on big enough dots', () => {
    expect(showBadge(point({ badge: 0 }), 'dots', 18)).toBe(true)
    expect(showBadge(point(), 'dots', 30)).toBe(false)
  })
  it('gives every mark a tab stop up to 60, then only the roving one', () => {
    expect(markTabIndex('dots', 60, false)).toBe(0)
    expect(markTabIndex('dots', 61, false)).toBe(-1)
    expect(markTabIndex('dots', 61, true)).toBe(0)
    expect(markTabIndex('heat', 3, false)).toBe(-1)
  })
})
