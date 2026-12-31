import { afterEach, expect, it } from 'vitest'
import { inOrder, moveTile, resetTiles, turnTile, useBento } from '@/lib/app/bento'
import { loneTile } from '@/components/shared/layout/bento'

const IDS = ['a', 'b', 'c']
const layout = () => useBento.getState().pages.start

afterEach(() => resetTiles('start'))

it('keeps where a tile was put, also when a new one comes with the next version', () => {
  moveTile('start', IDS, 'c', 'a')
  expect(inOrder(IDS, layout())).toEqual(['c', 'a', 'b'])
  expect(inOrder([...IDS, 'd'], layout())).toContain('d')
  expect(JSON.parse(localStorage.getItem('bento')!).start.order).toEqual(layout()?.order)
})

it('turns a tile to the whole row and back', () => {
  turnTile('start', 'b')
  expect(layout()?.turned).toEqual(['b'])
  turnTile('start', 'b')
  expect(layout()?.turned).toEqual([])
})

it('puts everything back', () => {
  moveTile('start', IDS, 'c', 'a')
  resetTiles('start')
  expect(layout()).toBeUndefined()
  expect(inOrder(IDS, layout())).toEqual(IDS)
})

it('gives the whole row to the last tile without a neighbour', () => {
  expect(loneTile([{ id: 'a' }, { id: 'b' }])).toBeUndefined()
  expect(loneTile([{ id: 'a' }, { id: 'b', span: 7 }, { id: 'c' }, { id: 'd' }])).toBe('d')
  expect(loneTile([{ id: 'a', narrow: 'tall' }, { id: 'b' }, { id: 'c' }])).toBeUndefined()
  expect(loneTile([{ id: 'a', narrow: 'row' }, { id: 'b' }, { id: 'c' }], ['c'])).toBe('b')
})
