import { describe, expect, it } from 'vitest'
import { regionOf } from '@/lib/teams/team-region'

describe('regionOf', () => {
  it('reads the home league first', () => {
    expect(regionOf('Game Changers BR', { region: 'Brazil' })).toBe('Americas')
    expect(regionOf('Game Changers LATAM', {})).toBe('Americas')
    expect(regionOf('Game Changers EMEA', { country: 'us' })).toBe('EMEA')
    expect(regionOf('Game Changers JPN', {})).toBe('Pacific')
    expect(regionOf('Game Changers Oceania', {})).toBe('Pacific')
    expect(regionOf('Challengers NA', {})).toBe('Americas')
    expect(regionOf('Challengers MENA', {})).toBe('EMEA')
    expect(regionOf('Challengers DACH', {})).toBe('EMEA')
    expect(regionOf('Challengers South Asia', {})).toBe('Pacific')
  })
  it('places a team with only an international league by where it is from', () => {
    expect(regionOf('VALORANT Masters', { country: 'gb', region: 'Europe' })).toBe('EMEA')
    expect(regionOf('VALORANT Masters', { country: 'sg', region: 'Southeast Asia' })).toBe(
      'Pacific',
    )
    expect(regionOf('VALORANT Masters', { country: 'kr', region: 'Korea' })).toBe('Pacific')
    expect(regionOf('VALORANT Masters', { country: 'cn', region: 'China' })).toBe('China')
    expect(regionOf('Game Changers Championship', { country: 'ca' })).toBe('Americas')
    expect(regionOf('VALORANT Masters', { region: 'Middle East' })).toBe('EMEA')
  })
  it('leaves a team with no league region and no place out of every region', () => {
    expect(regionOf('VALORANT Masters', {})).toBeUndefined()
  })
})
