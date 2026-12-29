import { expect, it } from 'vitest'
import { anyOf, SMALL, TRICKS } from '@/lib/app/moves'

it('never makes the same move twice in a row, and ends where it began', () => {
  for (const moves of [SMALL, TRICKS]) {
    const made = Array.from({ length: 200 }, () => anyOf(moves))
    expect(made.some((m, i) => m === made[i - 1])).toBe(false)
    expect(new Set(made).size).toBe(moves.length)
  }
  for (const { frames } of [...SMALL, ...TRICKS]) expect(frames.at(-1)?.transform).toBe('none')
})
