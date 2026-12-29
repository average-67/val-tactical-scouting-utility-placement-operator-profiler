import { expect, it } from 'vitest'
import { pageOf } from '@/lib/nav/nav'
import { dropTeam, pageSearch, parseSide, renameOpponent, searchFor } from '@/lib/nav/page-search'

it('keeps only the keys a page names and reads an empty window as all games', () => {
  const read = pageSearch('window', 'side')
  expect(read({ window: '', side: 'attacker', map: 'bind', team: 'x' })).toEqual({
    window: 'all',
    side: 'attacker',
  })
  expect(read({ window: 3, side: 'both' })).toEqual({ window: '3', side: undefined })
})

it('reads a number in the address as text', () => {
  expect(pageSearch('when', 'player')({ when: 2, player: 1989 })).toEqual({
    when: '2',
    player: '1989',
  })
})

it('keeps the choice of all maps only when it is true', () => {
  const read = pageSearch('all')
  expect(read({ all: true })).toEqual({ all: true })
  // as the address gives it back after a reload
  expect(read({ all: 'true' })).toEqual({ all: true })
  expect(read({ all: 'yes' })).toEqual({ all: undefined })
})

it('keeps the opened round on the match page only', () => {
  const all = { match: 'k', matchOn: 'haven', round: 12 }
  expect(searchFor('match', all)).toMatchObject({ match: 'k', matchOn: 'haven', round: '12' })
  expect(searchFor('players', all)).not.toHaveProperty('round')
})

it('drops team from an old query', () => {
  expect(dropTeam({ team: 'a', window: 'all' })).toEqual({ window: 'all' })
})

it('names the page of a team path and nothing for Start or other paths', () => {
  expect(pageOf('/teams/cloud9/operator')).toBe('operator')
  expect(pageOf('/teams/cloud9')).toBeUndefined()
  expect(pageOf('/accuracy')).toBeUndefined()
})

it('turns opponent into vs on Start, Matchup, Veto and Report and drops it elsewhere', () => {
  expect(renameOpponent('matchup', { opponent: 'b', window: 'all' })).toEqual({
    window: 'all',
    vs: 'b',
  })
  expect(renameOpponent(undefined, { opponent: 'b' })).toEqual({ vs: 'b' })
  expect(renameOpponent('operator', { opponent: 'b', window: 'all' })).toEqual({ window: 'all' })
  expect(renameOpponent('veto', { opponent: 'b', vs: 'c' })).toEqual({ vs: 'c' })
})

it('reads a side and drops the both-sides value and anything else', () => {
  expect(parseSide('attacker')).toBe('attacker')
  expect(parseSide('defender')).toBe('defender')
  expect(parseSide('both')).toBeUndefined()
  expect(parseSide(undefined)).toBeUndefined()
  expect(parseSide(3)).toBeUndefined()
})
