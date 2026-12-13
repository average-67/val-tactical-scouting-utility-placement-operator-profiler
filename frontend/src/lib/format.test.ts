import { describe, expect, it } from 'vitest'
import { BUY, sideWord } from './format'

describe('sideWord', () => {
  it('names the side the way the pages say it', () => {
    expect(sideWord('attacker')).toBe('attack')
    expect(sideWord('defender')).toBe('defence')
  })

  it('gives an empty word for no side or another value', () => {
    expect(sideWord()).toBe('')
    expect(sideWord('all')).toBe('')
  })
})

describe('BUY', () => {
  it('labels the four buy types', () => {
    expect(Object.keys(BUY)).toEqual(['pistol', 'eco', 'half', 'full'])
    expect(BUY.pistol).toBe('Pistol rounds')
    expect(BUY.half).toBe('Half buy')
  })
})
