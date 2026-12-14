import { describe, expect, it } from 'vitest'
import { agentKey, BUY, capitalise, csv, norm, sideTone, sideWord, splitCsv, title } from './format'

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

describe('capitalise', () => {
  it('raises the first letter and matches title', () => {
    expect(capitalise('operator')).toBe('Operator')
    expect(capitalise('Odin')).toBe('Odin')
    expect(capitalise('')).toBe('')
    expect(capitalise('judge')).toBe(title('judge'))
  })
})

describe('agentKey, splitCsv, sideTone', () => {
  it('keeps the old names', () => {
    expect(agentKey).toBe(norm)
    expect(splitCsv).toBe(csv)
  })
  it('normalises an agent name', () => {
    expect(agentKey('KAY/O')).toBe('kayo')
  })
  it('splits a list', () => {
    expect(splitCsv('a,b')).toEqual(['a', 'b'])
    expect(splitCsv()).toEqual([])
  })
  it('names the side token', () => {
    expect(sideTone('attacker')).toBe('side-1')
    expect(sideTone('defender')).toBe('side-2')
    expect(sideTone()).toBe('chart-1')
  })
})
