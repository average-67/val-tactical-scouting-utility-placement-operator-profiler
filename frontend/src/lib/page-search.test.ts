import { expect, it } from 'vitest'
import { pageOf } from './nav'
import { dropTeam, pageSearch } from './page-search'

it('keeps only the keys a page names and reads an empty window as none', () => {
  const read = pageSearch('window', 'side')
  expect(read({ window: '', side: 'attacker', map: 'bind', team: 'x' })).toEqual({ window: undefined, side: 'attacker' })
  expect(read({ window: 3, side: 'both' })).toEqual({ window: '3', side: undefined })
})

it('drops team from an old query', () => {
  expect(dropTeam({ team: 'a', window: 'all' })).toEqual({ window: 'all' })
})

it('names the page of a team path and nothing for Start or other paths', () => {
  expect(pageOf('/teams/cloud9/operator')).toBe('operator')
  expect(pageOf('/teams/cloud9')).toBeUndefined()
  expect(pageOf('/accuracy')).toBeUndefined()
})
