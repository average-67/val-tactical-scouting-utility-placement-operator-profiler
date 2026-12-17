import { describe, expect, it } from 'vitest'
import { rangeKey, splitWindow, windowLabel } from '@/lib/nav/window'

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2025')).toBe('Season 2025')
    expect(windowLabel('patches-10.05-11.00')).toBe('Patches 10.05–11.00')
    expect(windowLabel('patches-11.00-11.00')).toBe('Patch 11.00')
    expect(windowLabel('vct-americas-stage-2-2025')).toBe('VCT Americas Stage 2 2025')
  })

  it('labels patch ranges inside a season or an event', () => {
    expect(windowLabel('2025~patches-10.05-11.00')).toBe('Season 2025, Patches 10.05–11.00')
    expect(windowLabel('vct-americas-stage-2-2025~patches-11.00-11.00')).toBe(
      'VCT Americas Stage 2 2025, Patch 11.00',
    )
  })

  it('labels recent-map windows', () => {
    expect(windowLabel('last-10')).toBe('Last 10 maps')
  })

  it('does not throw on empty or doubled slug parts', () => {
    expect(windowLabel('')).toBe('')
    expect(windowLabel('a--b')).toBe('A  B')
  })
})

describe('splitWindow', () => {
  it('splits a scope and its patch range', () => {
    expect(splitWindow('2026~patches-16.2-16.4')).toEqual({
      scope: '2026',
      from: '16.2',
      to: '16.4',
    })
    expect(splitWindow('patches-16.17-16.17')).toEqual({ scope: 'all', from: '16.17', to: '16.17' })
    expect(splitWindow('2026')).toEqual({ scope: '2026', from: undefined, to: undefined })
  })

  it('round-trips through rangeKey', () => {
    expect(rangeKey('all', '10.05', '11.00')).toBe('patches-10.05-11.00')
    expect(rangeKey('vct-americas-stage-2-2025', '11.00', '11.00')).toBe(
      'vct-americas-stage-2-2025~patches-11.00-11.00',
    )
    for (const key of ['2026~patches-16.2-16.4', 'patches-16.17-16.17']) {
      const { scope, from, to } = splitWindow(key)
      expect(rangeKey(scope, from!, to!)).toBe(key)
    }
  })
})

describe('windowLabel without filters', () => {
  it('needs no second argument', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2026')).toBe('Season 2026')
  })
})
