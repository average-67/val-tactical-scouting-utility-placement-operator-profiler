import { describe, expect, it } from 'vitest'
import { windowLabel } from '@/lib/nav/window'

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2025')).toBe('Season 2025')
    expect(windowLabel('patches-10.05-11.00')).toBe('Patches 10.05–11.00')
    expect(windowLabel('patches-11.00-11.00')).toBe('Patch 11.00')
    expect(windowLabel('vct-americas-stage-2-2025')).toBe('VCT Americas Stage 2 2025')
  })

  it('does not throw on empty or doubled slug parts', () => {
    expect(windowLabel('')).toBe('')
    expect(windowLabel('a--b')).toBe('A  B')
  })
})

describe('windowLabel without filters', () => {
  it('needs no second argument', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2026')).toBe('Season 2026')
  })
})
