import { describe, expect, it } from 'vitest'
import { regionOf } from '@/lib/teams/team-region'

describe('regionOf', () => {
  it('reads the home league first', () => {
    expect(regionOf('Game Changers BR', 'made-in-brazil')).toBe('Americas')
    expect(regionOf('Game Changers LATAM', 'any')).toBe('Americas')
    expect(regionOf('Game Changers EMEA', 'any')).toBe('EMEA')
    expect(regionOf('Game Changers JPN', 'any')).toBe('Pacific')
    expect(regionOf('Game Changers Oceania', 'any')).toBe('Pacific')
  })
  it('places a team with only an international league by where it is from', () => {
    expect(regionOf('VALORANT Masters', 'fnatic')).toBe('EMEA')
    expect(regionOf('VALORANT Masters', 'team-heretics')).toBe('EMEA')
    expect(regionOf('VALORANT Masters', 'paper-rex')).toBe('Pacific')
    expect(regionOf('VALORANT Masters', 'gen-g')).toBe('Pacific')
    expect(regionOf('VALORANT Masters', 'bilibili-gaming')).toBe('China')
    expect(regionOf('VALORANT Masters', 'wolves-esports')).toBe('China')
    expect(regionOf('Game Changers Championship', 'shopify-rebellion-gold')).toBe('Americas')
  })
  it('leaves a team with no league region and no place out of every region', () => {
    expect(regionOf('VALORANT Masters', 'no-such-team')).toBeUndefined()
  })
})
