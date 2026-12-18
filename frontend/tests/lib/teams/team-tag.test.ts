import { describe, expect, it } from 'vitest'
import { teamTag } from '@/lib/teams/team-tag'

describe('teamTag', () => {
  it('takes the first letter of each word and keeps digits', () => {
    expect(teamTag('Cloud9 Kia')).toBe('C9K')
    expect(teamTag('Team Liquid Alienware')).toBe('TLA')
    expect(teamTag('G2 Esports')).toBe('G2E')
    expect(teamTag('100 Thieves')).toBe('100T')
  })
  it('gives a one-word name its first three letters', () => {
    expect(teamTag('Disguised')).toBe('DIS')
  })
  it('stays between 2 and 4 characters', () => {
    expect(teamTag('Shopify Rebellion Gold Black Edition')).toBe('SRGB')
    for (const name of [
      'Cloud9 Kia',
      'BNK FearX',
      'DN FREECS',
      'Fluxo W7M',
      'Kwangdong Freecs',
      'Hanwha Life Esports',
    ]) {
      expect(teamTag(name).length).toBeGreaterThanOrEqual(2)
      expect(teamTag(name).length).toBeLessThanOrEqual(4)
    }
  })
})
