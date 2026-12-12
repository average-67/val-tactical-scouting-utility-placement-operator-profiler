import { expect, test } from 'vitest'
import { type BoardRow, addToken, insertAfter, moveAcross, moveBy, moveOnto, moveToken, reconcile, removeToken } from './report-store'

test('reconcile keeps stored order, drops gone sections, appends new ones, keeps own blocks', () => {
  expect(reconcile(['b', 'x', 'own1', 'a'], ['a', 'b', 'c'], { own1: {} })).toEqual(['b', 'own1', 'a', 'c'])
})

test('moveBy stops at the ends; moveOnto takes the target place', () => {
  expect(moveBy(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
  expect(moveBy(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(moveOnto(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a'])
  expect(moveOnto(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
})

test('insertAfter puts a block after its neighbour, or at the end', () => {
  expect(insertAfter(['a', 'b'], 'a', 'n')).toEqual(['a', 'n', 'b'])
  expect(insertAfter(['a', 'b'], undefined, 'n')).toEqual(['a', 'b', 'n'])
})

const rows = (): BoardRow[] => [
  { id: 'bans', label: 'Bans', kind: 'entity', max: 3, items: ['Ahri', 'Azir'] },
  { id: 'picks', label: 'Picks', kind: 'entity', max: 2, items: ['Rell'] },
  { id: 'maps', label: 'Maps', kind: 'map', max: 3, items: ['bind'] },
]

test('moveToken reorders in a row and moves between rows of the same kind', () => {
  expect(moveToken(rows(), { row: 'bans', index: 0 }, { row: 'bans', index: 1 })[0].items).toEqual(['Azir', 'Ahri'])
  const moved = moveToken(rows(), { row: 'bans', index: 1 }, { row: 'picks', index: 0 })
  expect(moved[0].items).toEqual(['Ahri'])
  expect(moved[1].items).toEqual(['Azir', 'Rell'])
  // an index past the end lands last
  expect(moveToken(rows(), { row: 'bans', index: 0 }, { row: 'picks', index: 9 })[1].items).toEqual(['Rell', 'Ahri'])
})

test('moveToken refuses a full row, another kind, a duplicate and a missing place', () => {
  const full = moveToken(rows(), { row: 'bans', index: 0 }, { row: 'picks', index: 0 })
  expect(moveToken(full, { row: 'bans', index: 0 }, { row: 'picks', index: 0 })).toBe(full)
  const r = rows()
  expect(moveToken(r, { row: 'bans', index: 0 }, { row: 'maps', index: 0 })).toBe(r)
  const dup = [...r.slice(0, 1), { ...r[1], items: ['Ahri'] }]
  expect(moveToken(dup, { row: 'bans', index: 0 }, { row: 'picks', index: 0 })).toBe(dup)
  expect(moveToken(r, { row: 'bans', index: 5 }, { row: 'picks', index: 0 })).toBe(r)
  expect(moveToken(r, { row: 'nope', index: 0 }, { row: 'picks', index: 0 })).toBe(r)
})

test('addToken appends unless the row is full or already has it; removeToken drops one', () => {
  expect(addToken(rows(), 'bans', 'Orianna')[0].items).toEqual(['Ahri', 'Azir', 'Orianna'])
  const r = rows()
  expect(addToken(r, 'bans', 'Ahri')).toBe(r)
  expect(addToken(r, 'picks', 'Ahri')[1].items).toEqual(['Rell', 'Ahri'])
  expect(addToken(addToken(r, 'picks', 'Ahri'), 'picks', 'Azir')[1].items).toEqual(['Rell', 'Ahri'])
  expect(removeToken(r, 'bans', 0)[0].items).toEqual(['Azir'])
})

test('moveAcross: own blocks cross between the cover and later pages; the ends stop', () => {
  expect(moveAcross({ cover: ['a', 'o'], later: ['b'] }, 'o', 1)).toEqual({ cover: ['a'], later: ['o', 'b'] })
  expect(moveAcross({ cover: ['a'], later: ['o', 'b'] }, 'o', -1)).toEqual({ cover: ['a', 'o'], later: ['b'] })
  expect(moveAcross({ cover: ['a', 'o'], later: ['b'] }, 'a', 1)).toEqual({ cover: ['o', 'a'], later: ['b'] })
  const ends = { cover: ['o'], later: ['b'] }
  expect(moveAcross(ends, 'o', -1)).toBe(ends)
})
