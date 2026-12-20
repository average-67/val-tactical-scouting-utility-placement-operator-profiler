import { describe, expect, it } from 'vitest'
import { kindWords, KIND_WORDS } from '@/lib/stats/accuracy-words'

describe('kindWords', () => {
  it('names the tested kinds in words', () => {
    expect(kindWords('smoke_by_window')).toBe(KIND_WORDS.smoke_by_window)
    expect(kindWords('flash_combos')).not.toContain('_')
  })
  it('falls back to the kind with spaces', () => {
    expect(kindWords('some_new_kind')).toBe('some new kind')
  })
})
