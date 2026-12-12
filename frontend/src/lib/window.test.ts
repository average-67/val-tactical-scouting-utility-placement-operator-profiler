import { describe, expect, it } from 'vitest'
import { windowLabel } from './window'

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
    expect(windowLabel('vct-americas-stage-2-2025~patches-11.00-11.00')).toBe('VCT Americas Stage 2 2025, Patch 11.00')
  })

  it('labels recent-map windows', () => {
    expect(windowLabel('last-10')).toBe('Last 10 maps')
  })

  it('does not throw on empty or doubled slug parts', () => {
    expect(windowLabel('')).toBe('')
    expect(windowLabel('a--b')).toBe('A  B')
  })
})
