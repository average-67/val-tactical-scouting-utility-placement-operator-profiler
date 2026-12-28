import { expect, it } from 'vitest'
import { scoreOf } from '@/lib/forecast/score'

const turns = [
  { id: '1', taken: ['Vi'], list: ['Vi', 'Azir'] },
  { id: '2', taken: ['Azir', 'Zed'], list: ['Vi', 'Azir'] },
  { id: '3', taken: ['Jinx'], list: ['Jinx'] },
]

it('scores one name each, over the steps called so far', () => {
  expect(scoreOf(turns, [])).toEqual({ you: { count: 0, total: 0 }, us: { count: 0, total: 0 } })
  expect(scoreOf(turns, ['Zed', 'Zed'])).toEqual({
    you: { count: 1, total: 2 },
    us: { count: 1, total: 2 },
  })
})
