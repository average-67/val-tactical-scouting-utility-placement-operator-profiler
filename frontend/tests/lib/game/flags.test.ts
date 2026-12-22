import { describe, expect, it } from 'vitest'
import type { PlayerPlacesOutPlayers } from '@/api/generated'
import { HIDDEN_COUNTRIES, countryName, playerCountry } from '@/lib/game/flags'

const places: PlayerPlacesOutPlayers = {
  faker: { country: 'kr', region: 'Korea' },
  ivan: { country: 'ru', region: 'Europe' },
  olga: { country: 'BY', region: 'Europe' },
  lider: { country: null, region: 'Europe' },
}

describe('playerCountry', () => {
  it('trims and lowercases the handle before the lookup', () => {
    expect(playerCountry(places, 'faker')).toBe('kr')
    expect(playerCountry(places, '  FaKer ')).toBe('kr')
  })
  it('is undefined for unknown, empty or missing handles, a missing country and before the places load', () => {
    expect(playerCountry(places, 'no-such-player-zz')).toBeUndefined()
    expect(playerCountry(places, '')).toBeUndefined()
    expect(playerCountry(places, null)).toBeUndefined()
    expect(playerCountry(places, 'lider')).toBeUndefined()
    expect(playerCountry(undefined, 'faker')).toBeUndefined()
  })
  it('never shows Russia or Belarus, whatever the case of the code', () => {
    expect(HIDDEN_COUNTRIES).toEqual(['ru', 'by'])
    expect(playerCountry(places, 'ivan')).toBeUndefined()
    expect(playerCountry(places, 'Olga')).toBeUndefined()
  })
  it('names a country in English', () => {
    expect(countryName('kr')).toBe('South Korea')
  })
})
