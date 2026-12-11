import { expect, test } from 'vitest'
import { insertAfter, moveBy, moveOnto, reconcile } from './report-store'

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
