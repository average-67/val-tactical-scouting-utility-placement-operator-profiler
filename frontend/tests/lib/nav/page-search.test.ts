import { expect, it } from 'vitest'
import { pageOf } from '@/lib/nav/nav'
import {
  dropTeam,
  oldReplay,
  pageSearch,
  parseSide,
  renameOpponent,
  searchFor,
} from '@/lib/nav/page-search'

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

it('keeps the opened round on the match page only', () => {
  const all = { match: 'k', matchOn: 'haven', round: '12' }
  expect(searchFor('match', all)).toMatchObject({ match: 'k', matchOn: 'haven', round: '12' })
  expect(searchFor('players', all)).not.toHaveProperty('round')
})

it('keeps the map and the agent of the past meetings on Head to head', () => {
  const kept = searchFor('matchup', { matchMap: 'lotus', matchAgent: 'omen', matchVs: 'nrg' })
  expect(kept).toMatchObject({ matchMap: 'lotus', matchAgent: 'omen' })
  expect(kept).not.toHaveProperty('matchVs')
})

it('drops team from an old query', () => {
  expect(dropTeam({ team: 'a', window: 'all' })).toEqual({ window: 'all' })
})

it('names the page of a team path and nothing for Start or other paths', () => {
  expect(pageOf('/teams/cloud9/operator')).toBe('operator')
  expect(pageOf('/teams/cloud9')).toBeUndefined()
  expect(pageOf('/accuracy')).toBeUndefined()
})

it('turns opponent into vs on Start, Head to head and the report and drops it elsewhere', () => {
  expect(renameOpponent('matchup', { opponent: 'b', window: 'all' })).toEqual({
    window: 'all',
    vs: 'b',
  })
  expect(renameOpponent(undefined, { opponent: 'b' })).toEqual({ vs: 'b' })
  expect(renameOpponent('operator', { opponent: 'b', window: 'all' })).toEqual({ window: 'all' })
  expect(renameOpponent('maps', { opponent: 'b' })).toEqual({})
  expect(renameOpponent('report', { opponent: 'b', vs: 'c' })).toEqual({ vs: 'c' })
})

it('takes the series of an old veto replay link to the match', () => {
  expect(oldReplay({ replay: '77', window: 'all' })).toEqual({ match: '77', window: 'all' })
  expect(oldReplay({ window: 'all' })).toBeUndefined()
})

it('reads a side and drops the both-sides value and anything else', () => {
  expect(parseSide('attacker')).toBe('attacker')
  expect(parseSide('defender')).toBe('defender')
  expect(parseSide('both')).toBeUndefined()
  expect(parseSide(undefined)).toBeUndefined()
  expect(parseSide(3)).toBeUndefined()
})
