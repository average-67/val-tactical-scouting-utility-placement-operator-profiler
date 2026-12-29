import { beforeEach, expect, it } from 'vitest'
import { calledOf, scoreOf, useTally } from '@/lib/forecast/score'

const turns = [
  { id: '1', taken: ['Vi'], list: ['Vi', 'Azir'] },
  { id: '2', taken: ['Azir', 'Zed'], list: ['Vi', 'Azir'] },
]

beforeEach(() => useTally.setState({ calls: {} }))

it('is right only for a name that was taken, and only our first name counts', () => {
  expect(calledOf(turns[0], 'Zed')).toEqual({ name: 'Zed', you: false, us: true })
  expect(calledOf(turns[1], 'Zed')).toEqual({ name: 'Zed', you: true, us: false })
})

it('adds up over the series of one team, and forgets a series that is called again', () => {
  const { add, drop } = useTally.getState()
  add('g2|a|1', calledOf(turns[0], 'Zed'))
  add('g2|b|2', calledOf(turns[1], 'Zed'))
  add('t1|a|1', calledOf(turns[0], 'Vi'))
  expect(scoreOf(useTally.getState().calls, 'g2|')).toEqual({
    you: { count: 1, total: 2 },
    us: { count: 1, total: 2 },
  })
  expect(sessionStorage.getItem('calls')).toContain('t1|a|1')
  drop('g2|a|')
  expect(scoreOf(useTally.getState().calls, 'g2|').you).toEqual({ count: 1, total: 1 })
  expect(scoreOf(useTally.getState().calls, 't1|').you).toEqual({ count: 1, total: 1 })
})
