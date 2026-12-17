import { describe, expect, it } from 'vitest'
import { HIDDEN_COUNTRIES, countryName, playerCountry } from '@/lib/game/flags'
import data from '@/lib/game/player-countries.json'

describe('playerCountry', () => {
  it('ignores case and spaces in the handle', () => {
    const [handle, code] = Object.entries(data.countries).find(
      ([, c]) => !HIDDEN_COUNTRIES.includes(c),
    )!
    expect(playerCountry(handle)).toBe(code)
    expect(playerCountry(`  ${handle.toUpperCase()} `)).toBe(code)
  })
  it('is undefined for unknown, empty or missing handles', () => {
    expect(playerCountry('no-such-player-zz')).toBeUndefined()
    expect(playerCountry('')).toBeUndefined()
    expect(playerCountry(null)).toBeUndefined()
  })
  it('hides the hidden countries', () => {
    HIDDEN_COUNTRIES.push('xx')
    ;(data.countries as Record<string, string>)['hidden-test'] = 'xx'
    expect(playerCountry('hidden-test')).toBeUndefined()
    HIDDEN_COUNTRIES.pop()
  })
  it('names a country in English', () => {
    expect(countryName('kr')).toBe('South Korea')
  })
})
