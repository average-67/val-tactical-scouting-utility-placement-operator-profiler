import { expect, it } from 'vitest'
import { scrollCues } from '@/lib/app/scroll-cues'

it('offers more below until the last 40px and back to top after one screen', () => {
  expect(scrollCues(0, 900, 900)).toEqual({ more: false, away: false })
  expect(scrollCues(0, 3000, 900)).toEqual({ more: true, away: false })
  expect(scrollCues(1000, 3000, 900)).toEqual({ more: true, away: true })
  expect(scrollCues(2070, 3000, 900)).toEqual({ more: false, away: true })
})
