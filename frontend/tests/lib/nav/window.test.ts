import { describe, expect, it } from 'vitest'
import { ALL_GAMES, joinWindow, splitWindow, windowLabel } from '@/lib/nav/window'

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2025')).toBe('Season 2025')
    expect(windowLabel('2025,2026')).toBe('Season 2025, Season 2026')
    expect(windowLabel('patches-10.05-11.00')).toBe('Patches 10.05–11.00')
    expect(windowLabel('patches-11.00-11.00')).toBe('Patch 11.00')
    expect(windowLabel('vct-americas-stage-2-2025')).toBe('VCT Americas Stage 2 2025')
  })

  it('does not throw on empty or doubled slug parts', () => {
    expect(windowLabel('')).toBe('All games')
    expect(windowLabel('a--b')).toBe('A  B')
  })
})

describe('splitWindow and joinWindow', () => {
  it('reads seasons, events and a patch range, and writes them back in one order', () => {
    const key = '2025,2026~patches-16.2-16.4'
    expect(splitWindow(key)).toEqual({
      scopes: ['2025', '2026'],
      from: '16.2',
      to: '16.4',
    })
    expect(joinWindow({ ...splitWindow(key), scopes: ['2026', '2025'] })).toBe(key)
  })

  it('needs no season for a range, and no range for a season', () => {
    expect(splitWindow('patches-16.17-16.17')).toEqual({
      scopes: [],
      from: '16.17',
      to: '16.17',
    })
    expect(joinWindow({ scopes: [], from: '16.2', to: '16.4' })).toBe('patches-16.2-16.4')
    expect(joinWindow({ scopes: ['2026'] })).toBe('2026')
    expect(joinWindow({ scopes: [] })).toBe(ALL_GAMES)
  })
})
