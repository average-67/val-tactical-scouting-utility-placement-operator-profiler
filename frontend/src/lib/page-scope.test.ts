import { describe, expect, it } from 'vitest'
import { sameCut } from './page-scope'

const f = {
  windows: [
    { value: '2025', games: 41, also: ['all'] },
    { value: 'patches-11.00-11.00', games: 41 },
    { value: '2024', games: 20 },
    { value: 'patches-10.00-10.00', games: 20 },
  ],
}

describe('sameCut', () => {
  it('is true for one name and for names the API lists as the same maps', () => {
    expect(sameCut(f, '2025', '2025')).toBe(true)
    expect(sameCut(f, 'all', '2025')).toBe(true)
    expect(sameCut(f, '2025', 'all')).toBe(true)
  })

  it('is false for two different windows with the same map count', () => {
    expect(sameCut(f, '2025', 'patches-11.00-11.00')).toBe(false)
    expect(sameCut(f, '2024', 'patches-10.00-10.00')).toBe(false)
  })

  it('is false without a window name', () => {
    expect(sameCut(f, undefined, '2025')).toBe(false)
  })
})
