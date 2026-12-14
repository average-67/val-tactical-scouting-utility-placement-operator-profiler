import { describe, expect, it } from 'vitest'
import { abilityIcon, agentImage, mapImage, portrait, roleIcon, weaponImage } from './val-assets'

describe('portrait', () => {
  it('points at the lower case file of the agent', () => {
    expect(portrait('Jett')).toBe('/val/portrait/jett.webp')
    expect(portrait('KAY/O')).toBe('/val/portrait/kayo.webp')
    expect(portrait('kayo')).toBe('/val/portrait/kayo.webp')
  })
})

describe('image urls', () => {
  it('match the hand built paths', () => {
    expect(abilityIcon('sky-smoke')).toBe('/val/ability/sky-smoke.webp')
    expect(roleIcon('duelist')).toBe('/val/role-duelist.webp')
    expect(mapImage('ascent')).toBe('/val/map-ascent.webp')
    expect(mapImage('ascent', 'list')).toBe('/val/list-ascent.webp')
    expect(weaponImage('operator')).toBe('/val/operator.webp')
  })
})

describe('agentImage', () => {
  it('builds the icon path from any spelling', () => {
    expect(agentImage('Jett')).toBe('/val/jett.webp')
    expect(agentImage('KAY/O')).toBe('/val/kayo.webp')
  })
})
