import { describe, expect, it } from 'vitest'
import type { Sure } from '@/components/start/start-blocks'
import { withCard } from '@/components/start/start-cards'

describe('start cards', () => {
  it('keeps the cards that exist, in order', () => {
    const a = { key: 'a' } as Sure
    const b = { key: 'b' } as Sure
    expect(
      withCard([{ card: a, pending: false }, { pending: true }, { card: b, pending: false }]),
    ).toEqual([a, b])
  })
})
