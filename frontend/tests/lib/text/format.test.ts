import { describe, expect, it } from 'vitest'
import {
  agentKey,
  BUY,
  capitalise,
  sideTone,
  sideWord,
  splitCsv,
  tellApart,
} from '@/lib/text/format'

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
    expect(BUY.half).toBe('Force buy')
  })
})

describe('tellApart', () => {
  it('numbers only the names that stand more than once', () => {
    expect(tellApart(['C Site', 'A Main', 'C Site'])).toEqual(['C Site 1', 'A Main', 'C Site 2'])
  })
})

describe('capitalise', () => {
  it('raises the first letter', () => {
    expect(capitalise('operator')).toBe('Operator')
    expect(capitalise('Odin')).toBe('Odin')
    expect(capitalise('')).toBe('')
  })
})

describe('agentKey, splitCsv, sideTone', () => {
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
