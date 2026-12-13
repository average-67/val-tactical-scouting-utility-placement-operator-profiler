import { describe, expect, it } from 'vitest'
import { portrait } from './val-assets'

describe('portrait', () => {
  it('points at the lower case file of the agent', () => {
    expect(portrait('Jett')).toBe('/val/portrait/jett.webp')
    expect(portrait('KAY/O')).toBe('/val/portrait/kayo.webp')
    expect(portrait('kayo')).toBe('/val/portrait/kayo.webp')
  })
})
